// Dialog konfirmasi bertema ReOwn. Pakai: if (!(await askConfirm("..."))) return;
export function askConfirm(message, yes = "Ya, simpan") {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className =
      "m-auto w-[90%] max-w-sm rounded-[22px] border border-[#EBD3B5] bg-[#FFF7E9] p-6 text-center shadow-2xl backdrop:bg-stone-900/45";

    const text = document.createElement("p");
    text.className = "text-base font-bold text-stone-900";
    text.textContent = message;

    const row = document.createElement("div");
    row.className = "mt-5 grid grid-cols-2 gap-3";
    const button = (label, value, style) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.className = "rounded-full py-2.5 text-sm font-bold transition hover:-translate-y-0.5 " + style;
      b.onclick = () => dialog.close(value);
      return b;
    };
    row.append(
      button("Batal", "", "border border-stone-300 bg-white text-stone-800"),
      button(yes, "ya", "bg-[#D85834] text-white")
    );

    dialog.append(text, row);
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "ya");
    });
    document.body.appendChild(dialog);
    dialog.showModal();
  });
}