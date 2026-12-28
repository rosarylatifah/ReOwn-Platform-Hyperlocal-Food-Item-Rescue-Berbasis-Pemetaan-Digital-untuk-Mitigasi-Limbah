export const SELECT =
  "SELECT m.*, u.nama, u.email FROM contact_messages m JOIN users u ON u.id = m.user_id";

export const toMessage = (r) => ({
  id: r.id, kind: r.kind, subject: r.subject, body: r.body, status: r.status,
  createdAt: r.created_at, userName: r.nama, userEmail: r.email,
  reply: r.reply ? { text: r.reply, by: r.replied_by, at: r.replied_at } : undefined,
});