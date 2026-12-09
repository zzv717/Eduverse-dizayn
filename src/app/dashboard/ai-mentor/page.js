"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import {
  ArrowLeft,
  Bot,
  ImagePlus,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
  BarChart3,
} from "lucide-react";

const QUICK_PROMPTS = [
  "Mening hozirgi natijalarim va progressimni tahlil qilib ber",
  "Natijalarimga qarab menga shaxsiy o'quv rejasi tuzib ber",
  "Python'da for va while sikllarini misollar bilan tushuntir",
  "Kvadrat tenglama ildizlari formulasini tushuntirib ber",
];

const EMPTY_RESPONSE =
  "Kechirasiz, javob bo'sh qaytdi. Iltimos, qayta urinib ko'ring.";

export default function AiMentorPage() {
  const router = useRouter();

  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Assalomu alaykum! Men **EDUVERSE AI MENTOR**man. Sizning kurslaringiz, test natijalaringiz va o‘quv rejangiz asosida shaxsiy maslahat berishga, shuningdek Python, matematika va boshqa fanlarni tushuntirishga tayyorman. Nimadan boshlaymiz?",
    },
  ]);

  const [input, setInput] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [activeModel, setActiveModel] = useState("");
  const [error, setError] = useState("");

  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  function handleImageSelect(e) {
    const file = e.target.files?.[0];

    if (!file) return;

    if (file.size > 4 * 1024 * 1024) {
      setError("Rasm hajmi 4 MB dan kichik bo'lishi kerak.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageDataUrl(reader.result);
        setError("");
      }
    };

    reader.onerror = () => {
      setError("Rasmni o'qishda xatolik yuz berdi.");
    };

    reader.readAsDataURL(file);
  }

  async function sendMessage(customText) {
    const text = (
      typeof customText === "string" ? customText : input
    ).trim();

    if ((!text && !imageDataUrl) || streaming) return;

    setError("");

    const userMessage = {
      role: "user",
      content: text || "Ushbu rasmni tahlil qilib tushuntirib ber.",
      imageDataUrl: imageDataUrl || undefined,
    };

    const nextMessages = [...messages, userMessage];

    setMessages([
      ...nextMessages,
      { role: "assistant", content: "" },
    ]);

    setInput("");
    setImageDataUrl("");
    setStreaming(true);

    try {
      const res = await fetch("/api/ai-mentor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
            imageDataUrl: m.imageDataUrl,
          })),
        }),
      });

      if (res.status === 401) {
        router.push("/login");
        return;
      }

      const routedModel = res.headers.get("X-Routed-Via");

      if (routedModel) {
        setActiveModel(routedModel);
      }

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(
          errJson.error || "AI Mentor javob bera olmadi."
        );
      }

      if (!res.body) {
        throw new Error("Oqimli javob olinmadi.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");

      let buffer = "";
      let receivedText = false;

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();

          if (!trimmed.startsWith("data:")) continue;

          const dataStr = trimmed.slice(5).trim();

          if (dataStr === "[DONE]") continue;

          try {
            const parsed = JSON.parse(dataStr);
            const delta = parsed?.choices?.[0]?.delta?.content;

            if (typeof delta === "string" && delta.length > 0) {
              receivedText = true;

              setMessages((prev) => {
                if (prev.length === 0) return prev;

                const updated = [...prev];
                const lastIndex = updated.length - 1;
                const lastMessage = updated[lastIndex];

                updated[lastIndex] = {
                  ...lastMessage,
                  role: "assistant",
                  content: (lastMessage?.content || "") + delta,
                };

                return updated;
              });
            }
          } catch {
            // Noto'liq JSON bo'lagini o'tkazib yuboramiz.
          }
        }
      }

      const remaining = decoder.decode();

      if (remaining) {
        buffer += remaining;
      }

      if (!receivedText) {
        setMessages((prev) => {
          if (prev.length === 0) return prev;

          const updated = [...prev];
          const lastIndex = updated.length - 1;
          const lastMessage = updated[lastIndex];

          updated[lastIndex] = {
            ...lastMessage,
            role: "assistant",
            content: EMPTY_RESPONSE,
          };

          return updated;
        });
      }
    } catch (err) {
      setError(err.message || "Xatolik yuz berdi.");

      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setStreaming(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col bg-[#050b18] text-slate-100">
      {/* Fon neon nurlari */}
      <div className="pointer-events-none fixed -top-32 left-1/4 h-96 w-96 rounded-full bg-[#3985ff]/20 blur-[130px]" />
      <div className="pointer-events-none fixed bottom-0 right-1/4 h-96 w-96 rounded-full bg-[#00d9ff]/15 blur-[130px]" />

      {/* Yuqori panel */}
      <header className="relative z-10 border-b border-white/10 bg-[#050b18]/80 backdrop-blur-xl px-4 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#00d9ff]/50 hover:text-[#00d9ff]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </Link>

            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#3985ff] to-[#00d9ff] text-slate-950 shadow-[0_0_20px_rgba(0,217,255,0.4)]">
                <Bot className="h-5 w-5" />
              </div>

              <div>
                <h1 className="text-base font-bold text-white sm:text-lg">
                  EDUVERSE AI MENTOR
                </h1>

                <p className="text-[11px] text-[#00d9ff]">
                  {activeModel
                    ? `Faol model: ${activeModel}`
                    : "Shaxsiy ta'lim yordamchisi"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/development"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#3985ff]/40 bg-[#3985ff]/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-[#3985ff]/25"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Rivojlanish
            </Link>

            <button
              type="button"
              onClick={() => {
                if (!streaming) {
                  setMessages((prev) => prev.slice(0, 1));
                  setError("");
                }
              }}
              disabled={streaming}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 hover:border-rose-400/40 hover:text-rose-300 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              Tozalash
            </button>
          </div>
        </div>
      </header>

      {/* Tezkor savollar */}
      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 pt-4 sm:px-8">
        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={streaming}
              onClick={() => sendMessage(prompt)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#00d9ff]/25 bg-white/5 px-3.5 py-1.5 text-xs text-cyan-200 transition hover:border-[#00d9ff] hover:bg-[#00d9ff]/10 disabled:opacity-50"
            >
              <Sparkles className="h-3 w-3 text-[#00d9ff]" />
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Xabarlar oynasi */}
      <section className="relative z-10 mx-auto flex-1 w-full max-w-5xl space-y-4 overflow-y-auto px-4 py-6 sm:px-8">
        {messages.map((msg, idx) => {
          const isUser = msg.role === "user";

          return (
            <div
              key={idx}
              className={`flex gap-3 ${
                isUser ? "justify-end" : "justify-start"
              }`}
            >
              {!isUser && (
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#00d9ff]/40 bg-[#00d9ff]/10 text-[#00d9ff]">
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  isUser
                    ? "bg-gradient-to-br from-[#3985ff] to-[#2563eb] text-white shadow-[0_0_20px_rgba(57,133,255,0.25)]"
                    : "border border-white/10 bg-white/[0.05] text-slate-100 backdrop-blur-xl"
                }`}
              >
                {msg.imageDataUrl && (
                  <Image
                    src={msg.imageDataUrl}
                    alt="Yuklangan rasm"
                    width={640}
                    height={480}
                    unoptimized
                    className="mb-2 max-h-56 w-auto rounded-xl border border-white/15 object-contain"
                  />
                )}

                {isUser ? (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                ) : (
                  <div className="prose prose-invert prose-sm max-w-none prose-pre:rounded-xl prose-pre:bg-slate-950 prose-pre:border prose-pre:border-white/10 prose-code:text-[#00d9ff]">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm, remarkMath]}
                      rehypePlugins={[rehypeKatex]}
                    >
                      {msg.content || "..."}
                    </ReactMarkdown>
                  </div>
                )}
              </div>

              {isUser && (
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          );
        })}

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div ref={bottomRef} />
      </section>

      {/* Yozish paneli */}
      <footer className="relative z-10 border-t border-white/10 bg-[#050b18]/90 backdrop-blur-xl px-4 py-4 sm:px-8">
        <div className="mx-auto max-w-5xl">
          {imageDataUrl && (
            <div className="mb-2 inline-flex items-center gap-2 rounded-xl border border-[#00d9ff]/30 bg-white/5 p-2">
              <Image
                src={imageDataUrl}
                alt="Preview"
                width={48}
                height={48}
                unoptimized
                className="h-12 w-12 rounded-lg object-cover"
              />

              <button
                type="button"
                onClick={() => setImageDataUrl("")}
                className="rounded-full bg-white/10 p-1 text-slate-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2 rounded-2xl border border-white/15 bg-white/5 p-2 backdrop-blur-xl focus-within:border-[#00d9ff]/60">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Rasm yuklash"
              className="rounded-xl p-2.5 text-slate-300 transition hover:bg-white/10 hover:text-[#00d9ff]"
            >
              <ImagePlus className="h-5 w-5" />
            </button>

            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Savolingizni yozing (matematika, Python, shaxsiy tahlil)..."
              className="max-h-36 flex-1 resize-none bg-transparent py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />

            <button
              type="button"
              disabled={streaming || (!input.trim() && !imageDataUrl)}
              onClick={() => sendMessage()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3985ff] to-[#00d9ff] px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:opacity-90 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              Yuborish
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
}