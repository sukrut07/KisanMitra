"""Install the pinned, CPU-only pilot classifier under models/conc."""
from pathlib import Path
import hashlib
from tempfile import TemporaryDirectory
from urllib.request import urlopen

REVISION = "d76fe187be1c4c3a5474f835a7a70cd08c7ab085"
BASE = f"https://huggingface.co/imaflower/plantvillage-mobilenetv3/resolve/{REVISION}"
FILES = {
    "model.onnx":"c6a962f699ddc820108231b23454b6a4e242407044c2c2514a0f6294d35428fc",
    "model.onnx.data":"c03d114add89db13d850e5bbe0a7c09040cf6caf1acfbbd489c21234fa6dcb5e",
    "class_names.json":"75e9ab85f377dbee0719281946d0b8e6fee163b534512229742c93cd669a657a",
}

if __name__ == "__main__":
    target=Path(__file__).resolve().parents[1]/"models"/"conc"
    target.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=target) as temp:
        for name,expected in FILES.items():
            with urlopen(f"{BASE}/{name}",timeout=45) as response:
                data=response.read(32*1024**2)
            if hashlib.sha256(data).hexdigest()!=expected:
                raise ValueError(f"Unexpected hash for {name}")
            (Path(temp)/name).write_bytes(data)
        for name in FILES:
            (Path(temp)/name).replace(target/name)
    print(target/"model.onnx")
