import argparse
import getpass

from sqlalchemy.orm import Session

from .db import engine
from .security import Account, add_account

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("name")
    p.add_argument("--org", default="Maharashtra pilot")
    args = p.parse_args()
    with Session(engine) as s:
        add_account(
            s, Account(name=args.name, password=getpass.getpass()), "expert", args.org
        )
