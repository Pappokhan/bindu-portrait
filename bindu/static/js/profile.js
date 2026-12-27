"use strict";

(() => {
  const picker = document.querySelector("#avatar");
  const card = document.querySelector("#card");
  const change = (detail) => document.dispatchEvent(new CustomEvent("card-change", { detail }));
  const email = document.querySelector("#email");
  const field = document.querySelector("#current-field");
  const password = document.querySelector("#current");
  const remove = document.querySelector("[name=remove_avatar]");

  picker.addEventListener("change", async () => {
    const file = picker.files[0];
    if (!file) return;
    change({ photo: URL.createObjectURL(file) });
    if (remove) remove.checked = false;
    const small = await window.shrinkPhoto(file);
    if (small === file || picker.files[0] !== file) return;
    const box = new DataTransfer();
    box.items.add(new File([small], "photo", { type: small.type }));
    picker.files = box.files;
  });

  document.querySelectorAll("[name=card_shape]").forEach((input) => input.addEventListener("change", () => change({ shape: input.value })));
  document.querySelectorAll("[name=card_theme]").forEach((input) => input.addEventListener("change", () => change({ colors: input.dataset.colors })));
  if (remove) {
    remove.addEventListener("change", () => {
      if (remove.checked) picker.value = "";
      change({ photo: remove.checked ? card.dataset.empty : card.dataset.photo });
    });
  }

  const check = () => {
    const changed = email.value.trim().toLowerCase() !== email.dataset.current;
    field.hidden = !changed;
    password.required = changed;
  };
  email.addEventListener("input", check);
  check();
})();
