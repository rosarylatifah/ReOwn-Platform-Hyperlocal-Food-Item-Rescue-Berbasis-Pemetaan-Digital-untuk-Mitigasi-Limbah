export async function notify(exec, { userId, role, title, message, type = "info", link = null, orderCode = null }) {
  if (!userId) return;
  await exec.execute(
    "INSERT INTO notifications (user_id, role, title, message, type, link, order_code) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [userId, role, title.slice(0, 120), message.slice(0, 500), type, link, orderCode]
  );
}