"use strict";

(() => {
  const form = document.querySelector("#join");
  const problem = document.querySelector("#join-error");
  const preview = document.querySelector("#join-preview");
  const consent = document.querySelector("#join-consent");
  const button = form.querySelector("[type=submit]");
  const say = (message) => {
    problem.textContent = message;
    problem.hidden = !message;
  };

  form.photo.addEventListener("change", () => {
    const file = form.photo.files[0];
    preview.hidden = !file;
    consent.hidden = !file;
    if (file) preview.src = URL.createObjectURL(file);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const file = form.photo.files[0];
    if (!file && !form.message.value.trim()) {
      say(t("Add a photo or write a few words."));
      return;
    }
    if (file && !form.consent.checked) {
      say(t("Confirm that you may use this photo, then send again."));
      return;
    }
    say("");
    button.disabled = true;
    button.textContent = t("Sending");
    try {
      const data = new FormData();
      data.append("name", form.name.value);
      data.append("message", form.message.value);
      if (file) {
        data.append("photo", await window.shrinkPhoto(file), "photo");
        data.append("consent", "1");
      }
      const response = await fetch(`/api/join/${form.dataset.code}`, {
        method: "POST",
        headers: { "X-CSRFToken": document.querySelector('meta[name="csrf-token"]').content },
        body: data,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || t("Something went wrong. Try again."));
      document.querySelector("#join-form-side").hidden = true;
      document.querySelector("#join-done").hidden = false;
      window.scrollTo(0, 0);
    } catch (error) {
      say(error instanceof TypeError ? t("No connection. Check your internet and try again.") : error.message);
    } finally {
      button.disabled = false;
      button.textContent = t("Send");
    }
  });

  document.querySelector("#join-again").addEventListener("click", () => {
    form.message.value = "";
    form.photo.value = "";
    form.consent.checked = false;
    preview.hidden = true;
    consent.hidden = true;
    document.querySelector("#join-form-side").hidden = false;
    document.querySelector("#join-done").hidden = true;
  });
})();
