import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import { FiSend, FiArrowLeft, FiTrash2, FiCheck, FiSearch } from "react-icons/fi";
import api, { getErrorMessage } from "../../services/api";
import { getSocket } from "../../services/socket";
import { ROLE_LABELS } from "../../utils/roles";
import { formatDateTime, timeAgo } from "../../utils/formatDate";
import Avatar from "../../components/common/Avatar";
import Seo from "../../components/common/Seo";
import { Skeleton, Empty } from "../../components/admin/ui";
import ChatMonitor from "../../components/admin/ChatMonitor";

const clock = (value) => new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export default function TeamChat() {
  const me = useSelector((state) => state.auth.user);
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const [filter, setFilter] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);
  const typingTimer = useRef(null);
  const activeRef = useRef("");
  useEffect(() => {
  activeRef.current = activeId;
  }, [activeId]);
  const isSuperAdmin = me.role === "SUPER_ADMIN";
  const canMonitor = me.role === "SUPER_ADMIN";
  const [view, setView] = useState("chats");

  const loadContacts = useCallback(async () => {
    try {
      const { data } = await api.get("/chat/contacts");
      setContacts(data.contacts);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { loadContacts(); }, [loadContacts]);

  // Opening a conversation loads the history and clears the unread dot on the server.
  const openConversation = useCallback(async (id) => {
    setActiveId(id);
    setMessages([]);
    setTyping(false);
    try {
      const { data } = await api.get(`/chat/messages/${id}`);
      setMessages(data.messages);
      await api.put(`/chat/read/${id}`);
      setContacts((list) => list.map((c) => (c._id === id ? { ...c, unread: 0 } : c)));
      window.dispatchEvent(new Event("chat:unread-changed"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, []);

  // Live events.
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;
    const onMessage = (m) => {
      const other = m.from === me._id ? m.to : m.from;
      if (me.role === "STAFF" && m.to === me._id) loadContacts();
      setContacts((list) => list.map((c) => (c._id === other ? { ...c, lastMessage: m, unread: m.from !== me._id && activeRef.current !== other ? c.unread + 1 : c.unread } : c)));
      if (activeRef.current === other) {
        setMessages((list) => (list.some((x) => x._id === m._id) ? list : [...list, m]));
        if (m.from !== me._id) {
          socket.emit("chat:read", { with: other });
          window.dispatchEvent(new Event("chat:unread-changed"));
        }
      }
    };
    const onRead = ({ by, at }) => { if (activeRef.current === by) setMessages((list) => list.map((m) => (m.from === me._id && !m.readAt ? { ...m, readAt: at } : m))); };
    const onTyping = ({ from, typing: isTyping }) => { if (activeRef.current === from) setTyping(isTyping); };
    const onPresence = ({ userId, online, lastSeenAt }) => setContacts((list) => list.map((c) => (c._id === userId ? { ...c, online, lastSeenAt: lastSeenAt || c.lastSeenAt } : c)));
    const onDeleted = ({ _id }) => setMessages((list) => list.map((m) => (m._id === _id ? { ...m, deleted: true, text: "" } : m)));
    const onConversationDeleted = ({ pair }) => { setContacts((list) => list.map((c) => ([me._id, c._id].sort().join(":") === pair ? { ...c, lastMessage: null, unread: 0 } : c))); if (activeRef.current && pair.split(":").includes(activeRef.current)) { setActiveId(""); setMessages([]); } };
    socket.on("chat:message", onMessage);
    socket.on("chat:read", onRead);
    socket.on("chat:typing", onTyping);
    socket.on("presence:update", onPresence);
    socket.on("chat:deleted", onDeleted);
    socket.on("chat:conversation-deleted", onConversationDeleted);
    return () => {
      socket.off("chat:message", onMessage); socket.off("chat:read", onRead); socket.off("chat:typing", onTyping);
      socket.off("presence:update", onPresence); socket.off("chat:deleted", onDeleted); socket.off("chat:conversation-deleted", onConversationDeleted);
    };
  }, [me._id, me.role, loadContacts]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, typing]);

  const active = contacts.find((c) => c._id === activeId);

  const send = async (event) => {
    event.preventDefault();
    const body = text.trim();
    if (!body || !activeId || sending) return;
    setSending(true);
    const socket = getSocket();
    const done = (res) => {
      setSending(false);
      if (res?.ok === false) return toast.error(res.message || "Message not sent");
      setText("");
      return socket?.emit("chat:typing", { to: activeId, typing: false });
    };
    if (socket?.connected) {
      socket.emit("chat:send", { to: activeId, text: body }, done);
    } else {
      try {
        const { data } = await api.post(`/chat/messages/${activeId}`, { text: body });
        setMessages((list) => [...list, data.message]);
        done({ ok: true });
      } catch (error) { done({ ok: false, message: getErrorMessage(error) }); }
    }
  };

  const onType = (value) => {
    setText(value);
    const socket = getSocket();
    if (!socket || !activeId) return;
    socket.emit("chat:typing", { to: activeId, typing: true });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => socket.emit("chat:typing", { to: activeId, typing: false }), 1500);
  };

  const deleteConversation = async () => {
    if (!active || !window.confirm(`Delete the entire conversation with ${active.name}?`)) return;
    try { await api.delete(`/chat/conversations/${me._id}/${active._id}`); setContacts((list) => list.map((c) => (c._id === active._id ? { ...c, lastMessage: null, unread: 0 } : c))); setActiveId(""); setMessages([]); toast.success("Conversation deleted"); } catch (error) { toast.error(getErrorMessage(error)); }
  };

  const removeMessage = async (id) => {
    if (!window.confirm("Delete this message for everyone?")) return;
    try { await api.delete(`/chat/messages/${id}`); } catch (error) { toast.error(getErrorMessage(error)); }
  };

  const shown = useMemo(() => contacts.filter((c) => c.name.toLowerCase().includes(filter.toLowerCase())), [contacts, filter]);
  const presence = (c) => (c.online ? "Online" : c.lastSeenAt ? `Last seen ${timeAgo(c.lastSeenAt)}` : "Offline");

  return (
    <div>
      <Seo title="Team chat" />
      {canMonitor && (
        <div className="mb-3 inline-flex rounded-full p-1" style={{ background: "var(--surface-2)" }} role="tablist" aria-label="Chat view">
          {[["chats", "My chats"], ["monitor", "All conversations"]].map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)} className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${view === key ? "bg-brand text-white" : ""}`}>{label}</button>
          ))}
        </div>
      )}
      {canMonitor && view === "monitor" ? <ChatMonitor /> : (
      <div className={`card flex ${canMonitor ? "h-[calc(100dvh-13rem)]" : "h-[calc(100dvh-9.5rem)]"} min-h-112 overflow-hidden`}>
        {/* Contact list */}
        <aside className={`${activeId ? "hidden md:flex" : "flex"} w-full shrink-0 flex-col md:w-80`} style={{ borderRight: "1px solid var(--line)" }}>
          <div className="p-3" style={{ borderBottom: "1px solid var(--line)" }}>
            <h1 className="mb-2 px-1 text-lg font-bold">Team chat</h1>
            <div className="relative"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input className="input pl-9" placeholder="Search people" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Search people" /></div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? <div className="p-3"><Skeleton rows={5} /></div> : shown.length === 0 ? <p className="p-6 text-center text-sm text-gray-500">No one to chat with yet.</p> : shown.map((c) => (
              <button key={c._id} type="button" onClick={() => openConversation(c._id)} className={`flex w-full items-center gap-3 px-3 py-3 text-left transition hover:bg-brand/5 ${activeId === c._id ? "bg-brand/10" : ""}`}>
                <span className="relative"><Avatar user={c} size={42} /><span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 ${c.online ? "bg-green-500" : "bg-gray-400"}`} style={{ borderColor: "var(--surface)" }} aria-label={c.online ? "Online" : "Offline"} /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2"><span className="truncate font-semibold">{c.name}</span>{c.lastMessage && <span className="shrink-0 text-[11px] text-gray-500">{clock(c.lastMessage.createdAt)}</span>}</span>
                  <span className="flex items-center justify-between gap-2"><span className="truncate text-xs text-gray-500">{c.lastMessage ? (c.lastMessage.deleted ? "Message deleted" : c.lastMessage.text) : ROLE_LABELS[c.role]}</span>{c.unread > 0 && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-white" aria-label={`${c.unread} unread`}>{c.unread}</span>}</span>
                </span>
              </button>
            ))}
          </div>
        </aside>

        {/* Conversation */}
        <section className={`${activeId ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
          {!active ? (
            <div className="m-auto p-6"><Empty title="Select a conversation" text="Pick a teammate on the left to start chatting." /></div>
          ) : (
            <>
              <header className="relative shrink-0" style={{ borderBottom: "1px solid var(--line)" }}>
                <div className="flex items-center gap-3 px-3 py-3">
                  <button type="button" className="rounded-full p-2 hover:bg-black/5 md:hidden" onClick={() => setActiveId("")} aria-label="Back to people"><FiArrowLeft /></button>
                  <Avatar user={active} size={40} />
                  <div className="min-w-0 flex-1"><p className="truncate font-semibold">{active.name} <span className="text-xs font-normal text-gray-500">· {ROLE_LABELS[active.role]}</span></p><p className="text-xs" style={{ color: active.online ? "var(--color-leaf)" : "var(--muted)" }}>{typing ? "typing..." : presence(active)}</p></div>
                  {isSuperAdmin && <button type="button" onClick={deleteConversation} className="rounded-full p-2 text-red-400 transition-colors hover:bg-red-500/10" aria-label="Delete conversation" title="Delete conversation"><FiTrash2 /></button>}
                </div>
              </header>
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4" aria-live="polite">
                {messages.length === 0 && <p className="py-10 text-center text-sm text-gray-500">No messages yet. Say hello.</p>}
                {messages.map((m) => {
                  const mine = m.from === me._id;
                  return (
                    <div key={m._id} className={`group flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm sm:max-w-[70%] ${mine ? "rounded-br-sm bg-brand text-white" : "rounded-bl-sm"}`} style={mine ? undefined : { background: "var(--surface-2)" }}>
                        {m.deleted ? <p className="italic opacity-70">This message was deleted</p> : <p className="whitespace-pre-wrap wrap-break-word">{m.text}</p>}
                        <p className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${mine ? "text-white/80" : "text-gray-500"}`} title={formatDateTime(m.createdAt)}>
                          {clock(m.createdAt)}
                          {mine && !m.deleted && <span className="inline-flex" aria-label={m.readAt ? "Read" : "Sent"}><FiCheck size={11} />{m.readAt && <FiCheck size={11} className="-ml-1.5" />}</span>}
                          {isSuperAdmin && !m.deleted && <button type="button" onClick={() => removeMessage(m._id)} className="ml-1 opacity-0 transition group-hover:opacity-100 focus:opacity-100" aria-label="Delete message"><FiTrash2 size={11} /></button>}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
              {me.role === "STAFF" ? <p className="shrink-0 p-4 text-center text-sm text-gray-500" style={{ borderTop: "1px solid var(--line)" }}>User accounts can read messages but cannot reply.</p> : <form onSubmit={send} className="flex shrink-0 items-end gap-2 p-3" style={{ borderTop: "1px solid var(--line)" }}>
                <label htmlFor="chat-text" className="sr-only">Message</label>
                <textarea id="chat-text" rows={1} value={text} maxLength={2000} onChange={(e) => onType(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) send(e); }} placeholder="Write a message" className="input max-h-32 min-h-11 flex-1 resize-none" />
                <button type="submit" disabled={!text.trim() || sending} className="btn-primary h-11 w-11 shrink-0 p-0!" aria-label="Send message"><FiSend /></button>
              </form>}
            </>
          )}
        </section>
      </div>
      )}
    </div>
  );
}
