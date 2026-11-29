"use client";
import { useState } from "react";
import { ArrowRight, Leaf, MapPin, PanelTop, ShieldCheck, Sparkles } from "lucide-react";
import { api } from "../../app/types";
import { Field, Submit, Translate } from "../../app/panels";
import { isFirebaseConfigured, signInWithFirebaseGoogle } from "../../lib/firebase";

export function AuthShell({
  locale,
  surface,
  expert,
  t,
  busy,
  update,
}: {
  locale: string;
  surface: string;
  expert: boolean;
  t: Translate;
  busy: boolean;
  update: Submit;
}) {
  const [joining, join] = useState(false);
  const portalRole = expert ? "expert" : "farmer";

  return (
    <main className="entry">
      <div className="portalnav">
        <a className={!expert ? "chosen" : ""} href={"/" + locale + "/farmer"}>
          <Leaf size={17} />
          {t("farmer")}
        </a>
        <a className={expert ? "chosen" : ""} href={"/" + locale + "/dashboard"}>
          <PanelTop size={17} />
          {t("dashboard")}
        </a>
      </div>
      <div className="entrygrid">
        <div className="hero">
          <span className="location">
            <MapPin size={14} />
            {t("region")}
          </span>
          <div>
            <h1>{t(expert ? "expertHero" : "hero")}</h1>
            <p>{t(expert ? "expertSub" : "sub")}</p>
          </div>
        </div>
        <section className="auth">
          <span className="planticon">
            <img src="/brand/logo-icon.svg" alt="" width="40" height="31" />
          </span>
          <small>{t(surface)}</small>
          <h2>{t(joining ? "new" : "enter")}</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              void update(() => api(joining ? "/register" : "/login", data));
            }}
          >
            <Field autoComplete="username" name="name" label={t("name")} />
            <Field
              autoComplete={joining ? "new-password" : "current-password"}
              name="password"
              type="password"
              minLength={10}
              label={t("password")}
            />
            <button disabled={busy}>
              {t(joining ? "register" : "sign")}
              <ArrowRight size={17} />
            </button>
          </form>

          <div className="km-auth-actions">
            <div className="km-auth-divider">
              <span>{t("orSeparator")}</span>
            </div>

            <button
              type="button"
              className="secondary km-demo-cta"
              disabled={busy}
              onClick={() =>
                void update(() =>
                  api("/auth/demo-preview", { workspace: portalRole }),
                )
              }
            >
              <Sparkles size={16} />
              <span>{t("tryLiveDemo")}</span>
            </button>
            <small className="km-auth-hint">{t("demoPreviewHint")}</small>

            {isFirebaseConfigured ? (
              <button
                type="button"
                className="secondary km-firebase-btn"
                disabled={busy}
                onClick={() =>
                  void update(async () => {
                    const idToken = await signInWithFirebaseGoogle();
                    await api("/auth/firebase", {
                      id_token: idToken,
                      workspace: portalRole,
                    });
                  })
                }
              >
                <ShieldCheck size={16} />
                <span>{t("continueGoogle")}</span>
              </button>
            ) : (
              <p className="km-firebase-note">
                <ShieldCheck size={14} />
                <span>{t("firebaseReadyHint")}</span>
              </p>
            )}
          </div>

          {!expert && (
            <p>
              {t(joining ? "existing" : "noAccount")}{" "}
              <button
                type="button"
                className="textbtn"
                onClick={() => join(!joining)}
              >
                {t(joining ? "sign" : "register")}
              </button>
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
