"use client";

import { ShieldCheck, Sprout, Users } from "lucide-react";
import type { FarmPerson } from "../../app/types";

export type Translate = (key: string) => string;

export function PersonRoleIcon({ role, size = 14 }: { role: FarmPerson["role"]; size?: number }) {
  if (role === "family") return <Users size={size} aria-hidden="true" />;
  if (role === "extension") return <ShieldCheck size={size} aria-hidden="true" />;
  return <Sprout size={size} aria-hidden="true" />;
}

export function personRoleLabel(role: FarmPerson["role"], t: Translate) {
  if (role === "family") return t("roleFamily");
  if (role === "extension") return t("roleExtension");
  return t("roleFarmer");
}

export function FarmPeopleStrip({
  people,
  t,
}: {
  people?: FarmPerson[] | null;
  t: Translate;
}) {
  if (!people?.length) return null;
  return (
    <div className="km-people-strip" aria-label={t("farmPeopleTitle")}>
      {people.map((person, idx) => (
        <span key={`${person.role}-${person.name}-${idx}`} className={`km-person-pill is-${person.role}`}>
          <PersonRoleIcon role={person.role} size={13} />
          <b>{person.name}</b>
          <small>{personRoleLabel(person.role, t)}</small>
        </span>
      ))}
    </div>
  );
}
