import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { explain, MIN_PASSWORD } from "../account";
import { api, type Me, type MeChanges } from "../api/client";
import { useI18n } from "../i18n";
import { LANGUAGES } from "../languages";
import { MOTION_SETTINGS, motionSetting, setMotion } from "../motion";
import { useIsPhone } from "../phone";
import { HOME, LEARN, Link } from "../router";
import { isSoundOn, playSound, setSound } from "../sound";
import { setTheme, THEME_SETTINGS, themeSetting } from "../theme";
import { BackLink } from "./BackLink";
import { Field } from "./Field";
import { useLanguages } from "./LanguageChoice";
import { Select } from "./Select";
import { Title } from "./Title";

interface Props {
  me: Me;
  onChange: (changes: MeChanges) => Promise<unknown>;
  onDeleted: () => void;
}

function NameForm({ me, onChange }: Pick<Props, "me" | "onChange">) {
  const { t } = useI18n();
  const [name, setName] = useState(me.name);
  const save = useMutation({ mutationFn: onChange });
  const isEmpty = !name.trim();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isEmpty && !save.isPending) save.mutate({ name: name.trim() });
  };
  return (
    <form className="form" noValidate onSubmit={submit}>
      <Field
        label={t("name")}
        name="name"
        autoComplete="name"
        maxLength={60}
        value={name}
        error={isEmpty ? t("nameNeeded") : save.isError ? explain(save.error, t) : null}
        onChange={(value) => {
          setName(value);
          save.reset();
        }}
      />
      <button type="submit" className="secondary">
        {t("save")}
      </button>
      <p role="status">{save.isSuccess && t("saved")}</p>
    </form>
  );
}

function PasswordForm({ email }: { email: string }) {
  const { t } = useI18n();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [isChecked, setIsChecked] = useState(false);
  const change = useMutation({
    mutationFn: () => api.changePassword(current, next),
    onSuccess: () => {
      setCurrent("");
      setNext("");
      setIsChecked(false);
    },
  });
  const isShort = next.length < MIN_PASSWORD;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setIsChecked(true);
    if (current && !isShort && !change.isPending) change.mutate();
  };
  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    change.reset();
  };
  return (
    <form className="form" noValidate onSubmit={submit}>
      {/* Tells a password manager whose password this is. */}
      <input type="hidden" name="username" autoComplete="username" value={email} />
      <Field
        label={t("passwordNow")}
        name="current"
        type="password"
        autoComplete="current-password"
        maxLength={128}
        value={current}
        error={
          change.isError
            ? explain(change.error, t)
            : isChecked && !current
              ? t("passwordNeeded")
              : null
        }
        onChange={edit(setCurrent)}
      />
      <Field
        label={t("passwordNew")}
        name="new"
        type="password"
        autoComplete="new-password"
        maxLength={128}
        value={next}
        hint={t("passwordHint", { count: MIN_PASSWORD })}
        error={isChecked && isShort ? t("passwordShort", { count: MIN_PASSWORD }) : null}
        onChange={edit(setNext)}
      />
      <button type="submit" className="secondary">
        {t("changePassword")}
      </button>
      <p role="status">{change.isSuccess && t("passwordChanged")}</p>
    </form>
  );
}

function DeleteForm({ me, onDeleted }: Pick<Props, "me" | "onDeleted">) {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [proof, setProof] = useState("");
  const remove = useMutation({ mutationFn: api.deleteAccount, onSuccess: onDeleted });
  if (!isOpen)
    return (
      <button type="button" className="quiet" onClick={() => setIsOpen(true)}>
        {t("deleteAccount")}
      </button>
    );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (proof && !remove.isPending)
      remove.mutate(me.has_password ? { password: proof } : { email: proof });
  };
  return (
    <form className="form" noValidate onSubmit={submit}>
      <p>{t("deleteAbout")}</p>
      <Field
        label={t(me.has_password ? "password" : "deleteEmail")}
        name={me.has_password ? "password" : "email"}
        type={me.has_password ? "password" : "email"}
        autoComplete={me.has_password ? "current-password" : "off"}
        autoFocus
        maxLength={me.has_password ? 128 : 254}
        value={proof}
        error={
          remove.isError
            ? me.has_password
              ? explain(remove.error, t)
              : t("deleteEmailWrong")
            : null
        }
        onChange={(value) => {
          setProof(value);
          remove.reset();
        }}
      />
      <div className="form-actions">
        <button type="button" className="primary" onClick={() => setIsOpen(false)}>
          {t("keepAccount")}
        </button>
        <button type="submit" className="secondary" disabled={!proof}>
          {t("deleteForever")}
        </button>
      </div>
    </form>
  );
}

const THEME_NAMES = { auto: "themeAuto", light: "themeLight", dark: "themeDark" } as const;
const MOTION_NAMES = { auto: "motionAuto", on: "motionOn", off: "motionOff" } as const;

export function SettingsScreen({ me, onChange, onDeleted }: Props) {
  const { t, language } = useI18n();
  const learned = useLanguages().data?.find((item) => item.code === me.target_language);
  const isSame = me.ui_language === me.base_language;
  const set = useMutation({ mutationFn: onChange });
  const [motion, setMotionShown] = useState(motionSetting);
  const isPhone = useIsPhone();
  const [theme, setThemeShown] = useState(themeSetting);
  const [sound, setSoundShown] = useState(isSoundOn);
  return (
    <div className="account-page">
      <BackLink href={HOME} title={t("myWay")} />
      <Title className="screen-title" text={t("settings")} />

      <section aria-labelledby="settings-languages">
        <h2 id="settings-languages">{t("languages")}</h2>
        <div className="setting">
          <div>
            <h3>{t("learnedLabel")}</h3>
            <p>{t("learnedAbout")}</p>
          </div>
          <Link className="secondary" href={LEARN}>
            {learned?.title[language] ?? t("learnTitle")}
          </Link>
        </div>
        <div className="setting">
          <div>
            <h3>{t("languageLabel")}</h3>
            <p>{t("explanationsAbout")}</p>
          </div>
          <Select
            label={t("languageLabel")}
            value={me.base_language}
            options={LANGUAGES}
            // The buttons follow, unless another language was chosen for them.
            onChange={(code) =>
              set.mutate({ base_language: code, ...(isSame ? { ui_language: null } : {}) })
            }
          />
        </div>
        <div className="setting">
          <div>
            <h3>{t("uiLanguageLabel")}</h3>
            <p>{t("uiLanguageAbout")}</p>
          </div>
          <Select
            label={t("uiLanguageLabel")}
            value={me.ui_language}
            options={LANGUAGES}
            onChange={(code) => set.mutate({ ui_language: code === me.base_language ? null : code })}
          />
        </div>
        <p className="form-error" role="alert">
          {set.isError && explain(set.error, t)}
        </p>
      </section>

      {/* A wide screen has one look for now. */}
      {isPhone && (
        <section aria-labelledby="settings-theme">
          <h2 id="settings-theme">{t("theme")}</h2>
          <div className="setting">
            <div>
              <h3>{t("themeLabel")}</h3>
              <p>{t("themeAbout")}</p>
            </div>
            <Select
              label={t("themeLabel")}
              value={theme}
              options={THEME_SETTINGS.map((code) => ({ value: code, name: t(THEME_NAMES[code]) }))}
              onChange={(code) => {
                setTheme(code);
                setThemeShown(code);
              }}
            />
          </div>
        </section>
      )}

      <section aria-labelledby="settings-motion">
        <h2 id="settings-motion">{t("motion")}</h2>
        <div className="setting">
          <div>
            <h3>{t("motionLabel")}</h3>
            <p>{t("motionAbout")}</p>
          </div>
          <Select
            label={t("motionLabel")}
            value={motion}
            options={MOTION_SETTINGS.map((code) => ({ value: code, name: t(MOTION_NAMES[code]) }))}
            onChange={(code) => {
              setMotion(code);
              setMotionShown(code);
            }}
          />
        </div>
      </section>

      <section aria-labelledby="settings-sound">
        <h2 id="settings-sound">{t("sound")}</h2>
        <div className="setting">
          <div>
            <h3>{t("soundLabel")}</h3>
            <p>{t("soundAbout")}</p>
          </div>
          <Select
            label={t("soundLabel")}
            value={sound ? "on" : "off"}
            options={[
              { value: "on", name: t("soundOn") },
              { value: "off", name: t("soundOff") },
            ]}
            onChange={(code) => {
              setSound(code === "on");
              setSoundShown(code === "on");
              // Something to judge by at once.
              playSound("right");
            }}
          />
        </div>
      </section>

      <section aria-labelledby="settings-name">
        <h2 id="settings-name">{t("howToCall")}</h2>
        <NameForm me={me} onChange={onChange} />
      </section>

      <section aria-labelledby="settings-password">
        <h2 id="settings-password">{t("password")}</h2>
        <p>{t(me.has_password ? "passwordAbout" : "googleOnly")}</p>
        {me.has_password && <PasswordForm email={me.email ?? ""} />}
      </section>

      <section aria-labelledby="settings-delete">
        <h2 id="settings-delete">{t("deleteTitle")}</h2>
        <DeleteForm me={me} onDeleted={onDeleted} />
      </section>
    </div>
  );
}
