import { Extras } from "./lounge";
import { flagged } from "@orbit/shared-types";
import { Sparkles } from "lucide-react";
import { useAI } from "../ai";
import { Invite } from "../arena";
import { Dial } from "../calls";
import { useEffect, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { emojis, type Item, type Snapshot } from "@orbit/shared-types";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Reply,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { type Live, readable } from "./live";
import { Avatar } from "./squad";
import { Attachment, Recorder, upload } from "./media";
export function time(at: string) {
  const date = new Date(at.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00"));
  if (isNaN(+date)) return "";
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString([], { month: "short", day: "numeric" });
}
export function Thread({
  live,
  data,
  token,
  members,
}: {
  live: Live;
  data: Snapshot;
  token: string;
  members: () => void;
}) {
  const room = live.current!,
    me = data.me.id;
  const { items, queue, run, warn } = live;
  const [draft, write] = useState(""),
    [busy, setBusy] = useState(false);
  const [reply, quote] = useState<Item>(),
    [edit, revise] = useState<Item>(),
    [menu, options] = useState(""),
    [report, statusReport] = useState("");
  const list = useRef<HTMLDivElement>(null),
    field = useRef<HTMLTextAreaElement>(null),
    file = useRef<HTMLInputElement>(null);
  const last = useRef(0),
    follow = useRef(true);
  const peer = room.members.find((p) => p.id !== me);
  const contact = data.contacts.find(
    (c) => c.id === peer?.id && c.status === "accepted",
  );
  const names = room.members
    .filter((m) => live.typing[room.id + ":" + m.id])
    .map((m) => m.name);
  const status =
    room.kind === "group"
      ? room.members.length + " members"
      : contact?.online
        ? "Online"
        : contact?.last
          ? "Last seen " + time(contact.last)
          : contact
            ? "Offline"
            : "Outside your Squad";
  const key = items.at(-1)?.id;
  const virtual = useVirtualizer({
    count: items.length,
    getScrollElement: () => list.current,
    estimateSize: () => 98,
    overscan: 7,
    getItemKey: (i) => items[i].id,
  });
  useEffect(() => {
    if (!key || !follow.current) return;
    const frame = requestAnimationFrame(() =>
      virtual.scrollToIndex(items.length - 1, { align: "end" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [key, virtual, items.length]);
  function cancel() {
    quote(undefined);
    revise(undefined);
    write("");
    options("");
  }
  function typing(active: boolean) {
    if (!live.connected || (active && Date.now() - last.current < 2200)) return;
    last.current = active ? Date.now() : 0;
    void run({ op: "typing", room: room.id, active });
  }
  const assistant = useAI();
  function ask() {
    assistant.open({
      room: room.id,
      draft: draft.replace(/^@ai\b\s*/i, ""),
      insert: write,
    });
  }
  async function submit() {
    if (!draft.trim() || busy) return;
    if (!edit && /^@ai\b/i.test(draft)) {
      ask();
      return;
    }
    if (edit) {
      if (
        (await run({
          op: "edit",
          room: room.id,
          message: edit.id,
          body: draft,
        })) === undefined
      )
        return;
    } else live.send(draft, reply?.id);
    follow.current = true;
    typing(false);
    cancel();
  }
  async function attach(f: File, peaks?: number[]) {
    setBusy(true);
    try {
      const meta = await upload(f, room.id, token, peaks);
      live.send(peaks ? "" : draft, reply?.id, meta.id);
      follow.current = true;
      if (!peaks) cancel();
    } catch (e) {
      warn(readable(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="thread">
      <div className="threadhead">
        <button
          className="return"
          aria-label="Back to conversations"
          onClick={() => live.choose("")}
        >
          <ArrowLeft />
        </button>
        <Avatar
          person={room.kind === "dm" ? peer : undefined}
          online={room.kind === "dm" && contact?.online}
        />
        <div className="grow">
          <h3>{room.title}</h3>
          <p aria-live="polite">
            {names.length ? names.join(", ") + " typing…" : status}
          </p>
        </div>
        <Extras key={room.id} live={live} room={room.id} />
        {(room.kind === "group" || contact) && <Dial room={room} />}
        {room.kind === "group" && (
          <button aria-label="Group members" onClick={members}>
            <Users />
          </button>
        )}
      </div>
      {report && (
        <button onClick={() => statusReport("")}>{report} · Dismiss</button>
      )}
      {live.more && (
        <button
          className="earlier"
          onClick={() => {
            follow.current = false;
            void live.earlier();
          }}
        >
          Load earlier messages
        </button>
      )}
      <div
        className="stream"
        role="log"
        aria-label="Messages"
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 100;
          live.setAtEnd(follow.current);
        }}
      >
        {!items.length && (
          <div className="empty">
            <span className="face">👋</span>
            <h3>Start the conversation</h3>
            <p>Say hello to {room.title}.</p>
          </div>
        )}
        <div style={{ position: "relative", height: virtual.getTotalSize() }}>
          {virtual.getVirtualItems().map((row) => {
            const m = items[row.index],
              own = m.author === me;
            const label =
              room.members.find((p) => p.id === m.author)?.name ??
              "Former member";
            return (
              <div
                ref={virtual.measureElement}
                data-index={row.index}
                key={row.key}
                style={{ transform: "translateY(" + row.start + "px)" }}
                className={"entry " + (own ? "own" : "")}
              >
                <div className="bubble">
                  {!own && room.kind === "group" && <strong>{label}</strong>}
                  {m.reply && <blockquote>{m.reply.body}</blockquote>}
                  {m.game && !m.deleted && (
                    <Invite id={m.game} room={room.id} />
                  )}
                  {m.file && <Attachment file={m.file} token={token} />}
                  <div className="body">
                    {m.deleted ? "Message removed" : m.body}
                  </div>
                  <div className="meta">
                    {m.edited && !m.deleted ? "Edited · " : ""}
                    {time(m.at)}
                    {own && !m.deleted && (
                      <span
                        aria-label={
                          m.read ? "Read" : m.delivered ? "Delivered" : "Sent"
                        }
                        title={m.read + " read · " + m.delivered + " delivered"}
                        className={m.read ? "read" : ""}
                      >
                        {m.delivered ? (
                          <CheckCheck size={15} />
                        ) : (
                          <Check size={15} />
                        )}
                      </span>
                    )}
                    {!m.deleted && (
                      <button
                        aria-label="Message actions"
                        onClick={() => options(menu === m.id ? "" : m.id)}
                      >
                        <MoreHorizontal size={16} />
                      </button>
                    )}
                  </div>
                  {menu === m.id && (
                    <div className="actions">
                      {!own && (
                        <button
                          onClick={async () => {
                            options("");
                            const reason = prompt(
                              "Why are you reporting this message? A moderator can review the message and reason.",
                            )?.trim();
                            if (
                              reason &&
                              (await run({
                                op: "review",
                                action: "report",
                                room: room.id,
                                message: m.id,
                                reason,
                              }))
                            )
                              statusReport("Report submitted");
                          }}
                        >
                          Report
                        </button>
                      )}
                      {emojis.map((emoji) => (
                        <button
                          key={emoji}
                          onClick={() => {
                            void run({
                              op: "react",
                              room: room.id,
                              message: m.id,
                              emoji,
                            });
                            options("");
                          }}
                        >
                          {emoji}
                        </button>
                      ))}
                      <button
                        aria-label="Reply"
                        onClick={() => {
                          cancel();
                          quote(m);
                          field.current?.focus();
                        }}
                      >
                        <Reply />
                      </button>
                      {own && !m.game && (
                        <>
                          <button
                            aria-label="Edit message"
                            onClick={() => {
                              cancel();
                              revise(m);
                              write(m.body);
                              field.current?.focus();
                            }}
                          >
                            <Pencil />
                          </button>
                          <button
                            aria-label="Delete message"
                            onClick={() => {
                              if (confirm("Delete this message for everyone?"))
                                void run({
                                  op: "delete",
                                  room: room.id,
                                  message: m.id,
                                });
                              options("");
                            }}
                          >
                            <Trash2 />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                  {!!m.reactions.length && (
                    <div className="actions">
                      {[...new Set(m.reactions.map((r) => r.emoji))].map(
                        (emoji) => (
                          <button
                            key={emoji}
                            aria-pressed={m.reactions.some(
                              (r) => r.emoji === emoji && r.user === me,
                            )}
                            onClick={() =>
                              void run({
                                op: "react",
                                room: room.id,
                                message: m.id,
                                emoji,
                              })
                            }
                          >
                            {emoji}{" "}
                            {
                              m.reactions.filter((r) => r.emoji === emoji)
                                .length
                            }
                          </button>
                        ),
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {queue.some((m) => m.room === room.id) && (
        <div className="notice">
          {live.connected ? "Sending" : "Queued offline"} ·{" "}
          {queue.filter((m) => m.room === room.id).length}
        </div>
      )}
      {(edit || reply) && (
        <div className="notice">
          <span className="grow">
            {edit ? "Editing" : "Replying to"} ·{" "}
            {(edit ?? reply)?.body || "Attachment"}
          </span>
          <button aria-label="Cancel action" onClick={cancel}>
            <X />
          </button>
        </div>
      )}
      {flagged(draft) && (
        <div className="notice">
          <span className="grow">This may sound heated.</span>
          <button
            onClick={() =>
              assistant.open({
                room: room.id,
                task: "Mediator",
                draft,
                insert: write,
              })
            }
          >
            Review privately
          </button>
        </div>
      )}
      {room.kind === "dm" && !contact ? (
        <p className="notice">
          Add this person to your Squad to send messages.
        </p>
      ) : (
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {!edit && (
            <>
              <input
                hidden
                type="file"
                ref={file}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void attach(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                aria-label="Attach file"
                disabled={busy || !live.connected}
                onClick={() => file.current?.click()}
              >
                <Paperclip />
              </button>
            </>
          )}
          <button type="button" aria-label="Open Copilot" onClick={ask}>
            <Sparkles />
          </button>
          <textarea
            aria-label="Message"
            rows={1}
            ref={field}
            disabled={busy}
            value={draft}
            maxLength={4000}
            placeholder={busy ? "Uploading…" : "Write a message…"}
            onChange={(e) => {
              write(e.target.value);
              typing(!!e.target.value);
            }}
            onBlur={() => typing(false)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void submit();
              }
            }}
          />
          {!edit && !busy && live.connected && (
            <Recorder submit={attach} warn={warn} />
          )}
          <button
            className="accent"
            aria-label={edit ? "Save edit" : "Send message"}
            disabled={!draft.trim() || busy}
          >
            {edit ? <Check /> : <Send />}
          </button>
        </form>
      )}
    </div>
  );
}
