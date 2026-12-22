"use client";

import { FormEvent, useRef, useState } from "react";
import PhoneInput from "./PhoneInput";

type SubmitState = "idle" | "sending" | "success" | "error";

const fallbackError = "Не удалось отправить заявку. Позвоните нам или попробуйте ещё раз.";

async function request(url: string, options: RequestInit, timeout: number) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) {
      const message = result?.message;
      throw new Error(typeof message === "string" && message.length <= 160 ? message : fallbackError);
    }
    return result;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("Сервер отвечает слишком долго. Попробуйте отправить заявку ещё раз.");
    }
    if (error instanceof TypeError) throw new Error(fallbackError);
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}

export default function ProposalForm() {
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [submitMessage, setSubmitMessage] = useState("");
  const captcha = useRef<HTMLDivElement>(null);
  const [other, setOther] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    if (submitState === "sending" || !form.reportValidity()) return;

    const formData = new FormData(form);
    setSubmitState("sending");
    setSubmitMessage("");

    try {
      const { ticket, sitekey } = await request("/api/inquiry.php?challenge=1", { cache: "no-store" }, 10000);
      if (!ticket) throw new Error(fallbackError);
      let token = "";
      if (sitekey && captcha.current) {
        const { verifyVisitor } = await import("./verifyVisitor");
        token = await verifyVisitor(captcha.current, sitekey);
      }
      const result = await request("/api/inquiry.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket,
          token,
          facility: formData.get("facility"),
          details: formData.get("details") ?? "",
          name: formData.get("Имя"),
          phone: formData.get("Телефон"),
          email: formData.get("Почта"),
          city: formData.get("Город"),
          consent: formData.has("Согласие на обработку персональных данных"),
          website: formData.get("website"),
        }),
      }, 32000);
      if (!result.ok) throw new Error(fallbackError);

      form.reset();
      setOther(false);
      setSubmitMessage("Заявка отправлена. Мы свяжемся с вами.");
      setSubmitState("success");
    } catch (error) {
      setSubmitMessage(error instanceof Error && error.message ? error.message : fallbackError);
      setSubmitState("error");
    }
  }

  return (
    <form
      className="proposal-form"
      action="/api/inquiry.php"
      method="post"
      onSubmit={handleSubmit}
    >
      <noscript>Для отправки заявки включите JavaScript или позвоните по номеру <a href="tel:+79825582286">8 982 558 22 86</a>.</noscript>
      <label className="form-field facility-field">
        <span>Что нужно защитить от БПЛА?</span>
        <select name="facility" defaultValue="" required onChange={e => setOther(e.target.value === "other")}>
          <option value="" disabled>Выберите тип объекта</option>
          <option value="plant">Промышленное предприятие</option>
          <option value="fuel">Нефтегазовый объект или резервуары</option>
          <option value="power">Энергетический объект</option>
          <option value="transport">Транспортный объект</option>
          <option value="warehouse">Склад или логистический комплекс</option>
          <option value="communications">Объект связи</option>
          <option value="other">Другой объект</option>
        </select>
      </label>
      {other && (
        <label className="form-field facility-field">
          <span>Уточните тип объекта</span>
          <input name="details" placeholder="Например, водозабор" minLength={2} maxLength={100} required />
        </label>
      )}
      <label className="form-field">
        <span>Имя</span>
        <input type="text" name="Имя" autoComplete="name" placeholder="Как к вам обращаться" maxLength={100} required />
      </label>
      <label className="form-field">
        <span>Телефон</span>
        <PhoneInput />
      </label>
      <label className="form-field">
        <span>Почта</span>
        <input type="email" name="Почта" autoComplete="email" placeholder="name@company.ru" maxLength={160} required />
      </label>
      <label className="form-field">
        <span>Город</span>
        <input type="text" name="Город" autoComplete="address-level2" placeholder="Город размещения объекта" maxLength={120} required />
      </label>
      <label className="form-honeypot" aria-hidden="true">
        Не заполняйте это поле
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <label className="privacy-consent">
        <input type="checkbox" name="Согласие на обработку персональных данных" required />
        <span>
          Я ознакомлен(а) с{" "}
          <a href="/policy/">Политикой обработки персональных данных</a>{" "}
          и даю согласие на обработку моих персональных данных в целях обработки обращения и предоставления ответа на запрос.
        </span>
      </label>
      <div ref={captcha} className="captcha-slot" />
      <button type="submit" disabled={submitState === "sending"}>
        {submitState === "sending" ? "Отправляем…" : "Получить КП"}
        <span aria-hidden="true">→</span>
      </button>
      {submitState === "success" && (
        <p className="form-message success" role="status" aria-live="polite">
          {submitMessage}
        </p>
      )}
      {submitState === "error" && (
        <p className="form-message error" role="alert" aria-live="assertive">
          {submitMessage}
        </p>
      )}
    </form>
  );
}
