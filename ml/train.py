"""Train and export a preliminary classifier using a reviewed, group-split CSV."""

import argparse
import csv
import hashlib
import json
from pathlib import Path
import random

from PIL import Image
import torch
from torch.utils.data import DataLoader, Dataset
from torchvision import models, transforms


def inventory(path):
    groups, images, splits = {}, {}, {}
    with path.open(newline="") as f:
        for row in csv.DictReader(f):
            file = path.parent / row["path"]
            label = row["label"].strip().lower()
            group, split = row["group"].strip(), row["split"]
            if (
                split not in {"train", "val", "test", "field"}
                or not group
                or len(label.split("/")) != 2
            ):
                raise ValueError(f"Invalid manifest row for {file}")
            if groups.setdefault(group, split) != split:
                raise ValueError(f"Group leakage at {file}")
            with Image.open(file) as image:
                pixels = image.convert("RGB")
                digest = hashlib.sha256(
                    str(pixels.size).encode() + pixels.tobytes()
                ).digest()
            if digest in images:
                if images[digest] != (label, split):
                    raise ValueError(
                        f"Duplicate has conflicting label or split at {file}"
                    )
                continue
            images[digest] = label, split
            splits.setdefault(split, []).append((file, label))
    labels = sorted({label for _, label in splits["train"]})
    if len(labels) < 2 or any(not splits.get(s) for s in ["val", "test", "field"]):
        raise ValueError("Provide multiple classes and all four independent splits")
    for rows in splits.values():
        if set(label for _, label in rows) - set(labels):
            raise ValueError("Evaluation label absent from training")
    return splits, labels


class Photos(Dataset):
    def __init__(self, rows, labels, train):
        self.rows, self.labels = rows, labels
        ops = [transforms.Resize((224, 224))]
        if train:
            ops += [
                transforms.RandomHorizontalFlip(),
                transforms.ColorJitter(0.1, 0.1, 0.1),
            ]
        self.transform = transforms.Compose(
            ops
            + [
                transforms.ToTensor(),
                transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
            ]
        )

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, idx):
        path, label = self.rows[idx]
        with Image.open(path) as im:
            return self.transform(im.convert("RGB")), self.labels.index(label)


def run(args):
    random.seed(42)
    torch.manual_seed(42)
    splits, labels = inventory(args.manifest)
    loaders = {
        s: DataLoader(
            Photos(rows, labels, s == "train"), batch_size=16, shuffle=s == "train"
        )
        for s, rows in splits.items()
    }
    device = (
        "cuda"
        if torch.cuda.is_available()
        else "mps"
        if torch.backends.mps.is_available()
        else "cpu"
    )
    model = models.efficientnet_b0(weights=models.EfficientNet_B0_Weights.DEFAULT)
    model.classifier[1] = torch.nn.Linear(model.classifier[1].in_features, len(labels))
    model.to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.0003)
    loss = torch.nn.CrossEntropyLoss()
    for epoch in range(args.epochs):
        model.train()
        for images, targets in loaders["train"]:
            optimizer.zero_grad()
            loss(model(images.to(device)), targets.to(device)).backward()
            optimizer.step()
        print("Completed epoch", epoch + 1, flush=True)
    model.eval()

    @torch.inference_mode()
    def evaluate(split):
        logits, targets = [], []
        for x, y in loaders[split]:
            logits.append(model(x.to(device)).cpu())
            targets.append(y)
        return torch.cat(logits), torch.cat(targets)

    logits, targets = evaluate("val")
    temperature = min(
        [0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0, 4.0],
        key=lambda t: loss(logits / t, targets).item(),
    )
    report = {}
    for split in ["test", "field"]:
        logits, targets = evaluate(split)
        probs = (logits / temperature).softmax(1)
        confidence, predicted = probs.max(1)
        matrix = torch.bincount(
            targets * len(labels) + predicted, minlength=len(labels) ** 2
        ).reshape(len(labels), -1)
        report[split] = dict(
            n=len(targets),
            accuracy=(predicted == targets).float().mean().item(),
            coverage=(confidence >= args.threshold).float().mean().item(),
            confusion_matrix=matrix.tolist(),
            nll=loss(logits / temperature, targets).item(),
        )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    torch.jit.script(model.cpu()).save(str(args.output))
    meta = dict(
        labels=labels,
        crops=sorted({x.split("/")[0] for x in labels}),
        temperature=temperature,
        threshold=args.threshold,
        version=args.version,
        evaluation=report,
        seed=42,
        manifest_sha256=hashlib.sha256(args.manifest.read_bytes()).hexdigest(),
    )
    Path(str(args.output) + ".json").write_text(json.dumps(meta, indent=2))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("manifest", type=Path)
    p.add_argument("output", type=Path)
    p.add_argument("--version", required=True)
    p.add_argument("--epochs", type=int, default=8)
    p.add_argument("--threshold", type=float, default=0.85)
    args = p.parse_args()
    if args.epochs < 1 or not 0 < args.threshold <= 1:
        p.error("Invalid epochs or threshold")
    run(args)
