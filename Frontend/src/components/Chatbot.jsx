import { useContext, useEffect, useRef, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { ShopContext } from "../context/ShopContext";

const Chatbot = () => {
  const { backendUrl } = useContext(ShopContext);
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState([]);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [isOpen, isSending, messages]);

  const sendMessage = async (event) => {
    event.preventDefault();
    const message = input.trim();
    if (!message || isSending) return;

    setMessages((current) => [...current, { role: "user", text: message }]);
    setInput("");
    setIsSending(true);

    try {
      const response = await axios.post(`${backendUrl}/api/chat`, {
        message,
      });
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: response.data.answer,
          products: response.data.products || [],
        },
      ]);
    } catch (error) {
      const errorData = error.response?.data;
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text:
            errorData?.answer ||
            errorData?.message ||
            "The assistant is unavailable. Please try again later.",
          products: errorData?.products || [],
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      {isOpen && (
        <section
          role="dialog"
          aria-label="GlamMist shopping assistant"
          className="fixed bottom-20 right-4 z-[60] flex h-[min(75vh,620px)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl sm:right-6 sm:w-96"
        >
          <header className="flex items-center justify-between bg-black px-4 py-3 text-white">
            <div>
              <p className="font-medium">GlamMist Assistant</p>
              <p className="text-xs text-gray-300">
                Products, orders, delivery, and payments
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
              className="px-2 py-1 text-xl leading-none"
            >
              x
            </button>
          </header>

          <div
            role="log"
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto bg-gray-50 p-3"
          >
            {messages.length === 0 && (
              <div className="max-w-[85%] rounded-lg bg-white p-3 text-sm shadow-sm">
                Hi! Ask me to find a product or ask about delivery, payments, or
                your orders.
              </div>
            )}
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-lg p-3 text-sm ${
                    message.role === "user"
                      ? "bg-black text-white"
                      : "bg-white text-gray-800 shadow-sm"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{message.text}</p>
                  {message.products?.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {message.products.map((product) => (
                        <Link
                          key={product._id}
                          to={`/product/${product._id}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center gap-2 rounded border bg-white p-2 text-gray-800 hover:border-gray-400"
                        >
                          {product.image?.[0] && (
                            <img
                              src={product.image[0]}
                              alt={product.name}
                              className="h-12 w-12 rounded object-cover"
                            />
                          )}
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-medium">
                              {product.name}
                            </span>
                            <span className="block text-xs">
                              Rs. {product.price} ·{" "}
                              {product.stock > 0 ? "In stock" : "Out of stock"}
                            </span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {isSending && (
              <p className="text-xs text-gray-500">Assistant is replying...</p>
            )}
            <div ref={bottomRef} />
          </div>

          <p className="px-3 pt-2 text-[11px] text-gray-500">
            This assistant uses the store catalog and does not send messages to
            an external AI service.
          </p>
          <form onSubmit={sendMessage} className="flex gap-2 p-3">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={500}
              aria-label="Message the shopping assistant"
              placeholder="Ask a question..."
              className="min-w-0 flex-1 rounded border px-3 py-2 text-sm outline-none focus:border-black"
            />
            <button
              type="submit"
              disabled={isSending || !input.trim()}
              className="rounded bg-black px-3 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close shopping assistant" : "Open shopping assistant"}
        className="fixed bottom-5 right-4 z-[60] rounded-full bg-black px-5 py-3 text-sm font-medium text-white shadow-lg hover:bg-gray-800 sm:right-6"
      >
        {isOpen ? "Close chat" : "Chat with us"}
      </button>
    </>
  );
};

export default Chatbot;
