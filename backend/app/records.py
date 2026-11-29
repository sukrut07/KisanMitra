from .locales import Locale
from datetime import date
import time
from typing import Literal
from uuid import UUID

from fastapi import Depends, File, Form, HTTPException, Response, UploadFile
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from .db import db, field_notes, soil_reports, record_event
from .security import current
from .soil import extract


class Diary(BaseModel):
    request_id: UUID
    kind: Literal["irrigation","inspection","planting","harvest","general"]
    note: str = Field(min_length=1,max_length=2000,pattern=r"\S")
    occurred: date


class Reading(BaseModel):
    parameter: Literal["pH","EC","OC","N","P","K","Zn","Fe","B","Mn","Cu","S"]
    value: float = Field(ge=0,allow_inf_nan=False)
    unit: str = Field(max_length=30)

    @model_validator(mode="after")
    def validate_units(self):
        if self.parameter=="pH" and self.value>14:
            raise ValueError("pH exceeds 14")
        if self.parameter!="pH" and not self.unit.strip():
            raise ValueError("Enter the unit printed on the report")
        return self


class Confirm(BaseModel):
    source: str = Field(min_length=1,max_length=120,pattern=r"\S")
    measured: date
    values: list[Reading] = Field(min_length=1,max_length=20)
    draft_id: int | None = None

    @model_validator(mode="after")
    def distinct_parameters(self):
        if len({v.parameter for v in self.values})!=len(self.values):
            raise ValueError("Duplicate soil parameter")
        return self


def connect(api, prefix, get_farm, role):
    base=prefix+"/farms/{fid}"

    @api.post(base+"/diary")
    def diary(fid:int, data:Diary, u=Depends(current), s=Depends(db)):
        role(u,"farmer")
        get_farm(s,u,fid)
        values=data.model_dump(mode="json")
        values["occurred"]=data.occurred
        try:
            rid=s.execute(field_notes.insert().values(farm_id=fid,created=int(time.time()),**values)).inserted_primary_key[0]
            record_event(s,fid,u,"diary",rid)
            s.commit()
        except IntegrityError:
            s.rollback()
            saved=s.execute(select(field_notes).where(field_notes.c.farm_id==fid,
                            field_notes.c.request_id==str(data.request_id))).mappings().first()
            if not saved or any(saved[k]!=v for k,v in values.items()):
                raise HTTPException(409,"Conflicting entry")
            rid=saved["id"]
        return {"id":rid}

    @api.post(base+"/soil/extract")
    def upload(fid:int, file:UploadFile=File(), locale:Locale=Form("en"),u=Depends(current),s=Depends(db)):
        role(u,"farmer")
        get_farm(s,u,fid)
        data=file.file.read(5*1024**2+1)
        mime,values,status=extract(data,locale)
        source=(file.filename or "Soil report")[:120]
        rid=s.execute(soil_reports.insert().values(farm_id=fid,created=int(time.time()),confirmed=False,
            source=source,document=data,mime=mime,values=values)).inserted_primary_key[0]
        s.commit()
        return {"draft_id":rid,"source":source,"values":values,"status":status}

    @api.post(base+"/soil/confirm")
    def confirm(fid:int,data:Confirm,u=Depends(current),s=Depends(db)):
        role(u,"farmer")
        get_farm(s,u,fid)
        values=dict(source=data.source,measured=data.measured,values=[x.model_dump() for x in data.values],confirmed=True)
        if data.draft_id is None:
            rid=s.execute(soil_reports.insert().values(farm_id=fid,created=int(time.time()),**values)).inserted_primary_key[0]
        else:
            rid=data.draft_id
            if not s.execute(soil_reports.update().where(soil_reports.c.id==rid,soil_reports.c.farm_id==fid,
                        soil_reports.c.confirmed.is_(False)).values(**values)).rowcount:
                raise HTTPException(409,"Draft unavailable or already confirmed")
        record_event(s,fid,u,"soilCard",rid)
        s.commit()
        return {"id":rid}

    @api.get(base+"/soil/{rid}/document")
    def document(fid:int,rid:int,u=Depends(current),s=Depends(db)):
        get_farm(s,u,fid)
        row=s.execute(select(soil_reports.c.document,soil_reports.c.mime).where(soil_reports.c.id==rid,
             soil_reports.c.farm_id==fid,soil_reports.c.confirmed.is_(True))).first()
        if not row or row.document is None:
            raise HTTPException(404,"Document unavailable")
        return Response(row.document,media_type=row.mime,headers={"Cache-Control":"private, no-store",
                        "Content-Disposition":"attachment","X-Content-Type-Options":"nosniff"})
