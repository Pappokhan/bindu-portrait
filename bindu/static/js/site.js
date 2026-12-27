"use strict";

window.t = (message, values = {}) => Object.entries(values).reduce(
  (text, [name, value]) => text.replaceAll(`{${name}}`, value),
  (window.BANGLA && window.BANGLA[message]) || message,
);

window.shrinkPhoto = async (file) => {
  const side = 1600;
  try {
    const picture = await createImageBitmap(file);
    const ratio = Math.min(1, side / Math.max(picture.width, picture.height));
    if (ratio === 1 && file.size < 700000 && /^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * ratio);
    canvas.height = Math.round(picture.height * ratio);
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const type = /png|webp/.test(file.type) ? "image/webp" : "image/jpeg";
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, type, 0.88); });
    return blob && blob.size < file.size ? blob : file;
  } catch (error) {
    return file;
  }
};

(() => {
  const pageLanguage = document.documentElement.lang === "bn" ? "bn-BD" : undefined;
  window.pageLanguage = pageLanguage;
  document.querySelectorAll("dialog [data-close]").forEach((button) => {
    button.addEventListener("click", () => button.closest("dialog").close());
  });
  document.querySelectorAll("time[datetime]").forEach((item) => {
    const date = new Date(item.dateTime);
    item.textContent = date.toLocaleString(pageLanguage, { dateStyle: "medium", timeStyle: item.dataset.time ? "short" : undefined });
  });

  const share = document.querySelector("#share");
  window.openShare = (slug, url) => {
    const link = encodeURIComponent(url);
    share.querySelector("#share-link").value = url;
    share.querySelector("#share-open").href = url;
    share.querySelector("#share-whatsapp").href = `https://wa.me/?text=${encodeURIComponent(t("I made something for you: {url}", { url }))}`;
    share.querySelector("#share-facebook").href = `https://www.facebook.com/sharer/sharer.php?u=${link}`;
    share.querySelector("#share-qr").src = `/g/${slug}/qr.svg`;
    share.querySelector("#share-qr-file").href = `/g/${slug}/qr.svg`;
    share.dataset.slug = slug;
    share.querySelector("#group-row").hidden = true;
    share.querySelector("#share-manage").hidden = true;
    share.querySelector("#share-group").hidden = false;
    share.querySelector("#group-note").textContent = "";
    share.showModal();
  };
  const copyFrom = (button, field) => {
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(field.value);
      } catch (error) {
        field.select();
        document.execCommand("copy");
      }
      button.textContent = t("Copied");
      setTimeout(() => { button.textContent = t("Copy link"); }, 1800);
    });
  };
  const openGroup = async (slug) => {
    const response = await fetch(`/api/gifts/${slug}/group`, {
      method: "POST",
      headers: { "X-CSRFToken": document.querySelector('meta[name="csrf-token"]').content },
    }).catch(() => null);
    return response && response.ok ? response.json() : null;
  };
  document.querySelectorAll("[data-copy]").forEach((button) => copyFrom(button, document.getElementById(button.dataset.copy)));
  document.querySelectorAll("[data-open-group]").forEach((button) => button.addEventListener("click", async () => {
    if (await openGroup(button.dataset.openGroup)) window.location.reload();
    else window.alert(t("No connection. Check your internet and try again."));
  }));
  if (share) {
    copyFrom(share.querySelector("#share-copy"), share.querySelector("#share-link"));
    copyFrom(share.querySelector("#group-copy"), share.querySelector("#group-link"));
    share.querySelector("#share-group").addEventListener("click", async (event) => {
      const result = await openGroup(share.dataset.slug);
      const groupNote = share.querySelector("#group-note");
      if (!result) {
        groupNote.textContent = t("No connection. Check your internet and try again.");
        return;
      }
      event.target.hidden = true;
      share.querySelector("#group-link").value = result.url;
      share.querySelector("#group-row").hidden = false;
      share.querySelector("#share-manage").href = result.manage;
      share.querySelector("#share-manage").hidden = false;
      groupNote.textContent = t("Send it to friends, not to the person who gets the gift.");
    });
  }

  document.querySelectorAll("[data-share]").forEach((button) => {
    button.addEventListener("click", () => window.openShare(button.dataset.share, button.dataset.url));
  });
  document.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!window.confirm(t("Delete this gift? The link stops working and the photo is erased."))) return;
      button.disabled = true;
      const response = await fetch(`/api/gifts/${button.dataset.delete}`, {
        method: "DELETE",
        headers: { "X-CSRFToken": document.querySelector('meta[name="csrf-token"]').content },
      }).catch(() => null);
      if (response && response.ok) window.location.reload();
      else {
        button.disabled = false;
        window.alert(t("The gift was not deleted. Check your connection and try again."));
      }
    });
  });
  document.querySelectorAll("[data-reveal]").forEach((button) => {
    const field = document.getElementById(button.dataset.reveal);
    const label = document.querySelector(`label[for="${field.id}"]`).textContent;
    button.addEventListener("click", () => {
      const shown = field.type === "password";
      field.type = shown ? "text" : "password";
      button.textContent = shown ? t("Hide") : t("Show");
      button.setAttribute("aria-label", t(shown ? "Hide {name}" : "Show {name}", { name: label }));
    });
  });
  document.querySelectorAll("form[data-confirm]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      if (!window.confirm(form.dataset.confirm)) event.preventDefault();
    });
  });

  const countdown = document.querySelector("[data-countdown]");
  if (countdown) {
    const target = Date.now() + (Number(countdown.dataset.countdown) + 1) * 1000;
    const update = () => {
      const left = Math.max(0, Math.round((target - Date.now()) / 1000));
      if (!left) {
        clearInterval(timer);
        setTimeout(() => window.location.reload(), 1500);
      }
      const parts = [[Math.floor(left / 86400), "days"], [Math.floor(left / 3600) % 24, "hours"],
        [Math.floor(left / 60) % 60, "minutes"], [left % 60, "seconds"]];
      countdown.replaceChildren(...parts.map(([value, name]) => {
        const part = document.createElement("span");
        const number = document.createElement("b");
        number.textContent = value;
        part.append(number, ` ${t(name)}`);
        return part;
      }));
    };
    const timer = setInterval(update, 1000);
    update();
  }
})();
