import React, { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { UserCircleIcon } from "@heroicons/react/24/solid";
import axios from "axios";
import { scrollUtils, touchUtils } from "../lib/utils";
import { useRealtimeAudio } from "../hooks/useRealtimeAudio";
import { ChatSidebar } from "../components/ChatSidebar";
import { VoiceCenterStage } from "../components/VoiceCenterStage";

const TypingAnimation = () => (
  <div className="flex items-center space-x-1 p-1 bg-muted/50 rounded-full w-fit">
    <div
      className="w-1 h-1 bg-muted-foreground/60 rounded-full animate-bounce"
      style={{ animationDuration: "0.8s" }}
    ></div>
    <div
      className="w-1 h-1 bg-muted-foreground/60 rounded-full animate-bounce"
      style={{ animationDuration: "0.8s", animationDelay: "0.2s" }}
    ></div>
    <div
      className="w-1 h-1 bg-muted-foreground/60 rounded-full animate-bounce"
      style={{ animationDuration: "0.8s", animationDelay: "0.4s" }}
    ></div>
  </div>
);

interface Message {
  text: string;
  timestamp: Date;
  isLeia: boolean;
  id?: string; // Agregar ID único para anclas
  sequence?: number;
}

interface Exercise {
  description: string;
}

interface Configuration {
  mode: string;
  askSolution: boolean;
  evaluateSolution: boolean;
  data: {
    messages?: Message[];
    link?: string;
  };
}

interface Replication {
  name: string;
  duration: number;
  isActive: boolean;
  isRepeatable: boolean;
  code: string;
  form: string;
}

interface Session {
  isTest: boolean;
  startedAt: string;
  finishedAt: string | null | undefined;
  isRunnerInitialized: boolean;
  result: string | null | undefined;
  evaluation: string | null | undefined;
  score: number | null | undefined;
}

export const Chat = () => {
  const navigate = useNavigate();
  const { sessionId } = useParams();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessageText, setNewMessageText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [concluding, setConcluding] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [configuration, setConfiguration] = useState<Configuration | null>(
    null
  );
  const [replication, setReplication] = useState<Replication | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [redirectingIn, setRedirectingIn] = useState(6);
  const [failedMessage, setFailedMessage] = useState<string | null>(null);
  const [retryingMessage, setRetryingMessage] = useState(false);
  const [audioMode, setAudioMode] = useState<"text" | "audio">("text");
  const chatMessagesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastLeiaMessageRef = useRef<HTMLDivElement>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [_showScrollButton, setShowScrollButton] = useState(false);
  const [_hasNewMessages, setHasNewMessages] = useState(false);

  const realtimeAudio = useRealtimeAudio({
    sessionId: sessionId || "",
    enabled: audioMode === "audio",
    onTranscriptComplete: useCallback(
      (
        transcript: string,
        isLeia: boolean,
        timestamp: Date,
        sequence: number
      ) => {
        const newMessage: Message = {
          text: transcript,
          timestamp: timestamp,
          isLeia,
          id: generateMessageId(),
          sequence: sequence,
        };
        setMessages((prev) => {
          const updated = [...prev, newMessage];

          return updated.sort((a, b) => {
            if (a.sequence !== undefined && b.sequence !== undefined) {
              return a.sequence - b.sequence;
            }
            return (
              new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
            );
          });
        });
      },
      []
    ),
    onError: useCallback((error: Error) => {
      console.error("Realtime audio error:", error);
      setLoadError(error.message);
    }, []),
  });


  // Función para scroll a un mensaje específico de Leia
  const scrollToLeiaMessage = useCallback((messageId: string) => {
    scrollUtils.scrollToElement(`message-${messageId}`, {
      behavior: "smooth",
      block: "center" as ScrollLogicalPosition,
    });
  }, []);

  // Función para generar ID único para mensajes
  const generateMessageId = () => {
    return `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  };

  // Función para reenviar mensaje fallido
  const retryFailedMessage = async () => {
    if (!failedMessage || retryingMessage) return;

    setRetryingMessage(true);

    // Primero remover el mensaje de error
    setMessages((prev) => prev.slice(0, -1));

    setSendingMessage(true);

    // Limpiar el mensaje fallido ya que estamos reintentando
    setFailedMessage(null);

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_APP_BACKEND
        }/api/v1/interactions/${sessionId}/messages`,
        {
          message: failedMessage,
        }
      );

      if (response.status === 200) {
        const leiaMessage: Message = {
          text: response.data.message,
          timestamp: new Date(),
          isLeia: true,
          id: generateMessageId(),
        };

        setMessages((prev) => [...prev, leiaMessage]);
      }
    } catch (error) {
      // Si falla de nuevo, guardar el mensaje fallido y mostrar error
      setFailedMessage(failedMessage);
      setMessages((prev) => [
        ...prev,
        {
          text: "This message is taking longer than usual.",
          timestamp: new Date(),
          isLeia: true,
          id: generateMessageId(),
        },
      ]);
    } finally {
      setSendingMessage(false);
      setRetryingMessage(false);
    }
  };

  const handleTextareaResize = useCallback(() => {
    const textarea = inputRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      const newHeight = Math.min(textarea.scrollHeight, 150);
      textarea.style.height = `${newHeight}px`;
    }
  }, []);

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNewMessageText(e.target.value);
    handleTextareaResize();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as any);
    }
  };

  const loadData = useCallback(async () => {
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_APP_BACKEND}/api/v1/interactions/${sessionId}`
      );

      if (response.status === 200) {
        setExercise(response.data.leia.leia.spec.problem.spec);
        setConfiguration(response.data.leia.configuration);
        setReplication(response.data.replication);
        setSession(response.data.session);
        localStorage.setItem("sessionId", response.data.session.id);
        localStorage.setItem(
          "exercise",
          JSON.stringify(response.data.leia.leia.spec.problem.spec)
        );
        localStorage.setItem(
          "configuration",
          JSON.stringify(response.data.leia.configuration)
        );
        localStorage.setItem(
          "replication",
          JSON.stringify(response.data.replication)
        );
        localStorage.setItem("session", JSON.stringify(response.data.session));
        console.log("session", response.data.session);

        console.log("Backend leia data:", response.data.leia);
        console.log("Audio mode value:", response.data.leia?.audioMode);

        if (response.data.leia?.audioMode === "realtime") {
          console.log("Audio mode detected, switching to audio interface");
          setAudioMode("audio");
        }
        let messages = response.data.messages;

        if (
          response.data.leia.configuration?.mode === "transcription" &&
          response.data.leia.configuration?.data?.messages
        ) {
          messages = response.data.leia.configuration.data.messages;
        }

        const sortedMessages = messages
          .sort(
            (a: Message, b: Message) =>
              new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          )
          .map((msg: Message) => ({
            ...msg,
            id: msg.id || generateMessageId(),
          }));
        setMessages(sortedMessages);
      }
    } catch (error: any) {
      setLoadError(
        error.response?.data?.error || "An unexpected error occurred"
      );
    }
    setTimeout(() => {
      setLoading(false);
    }, 1000);
  }, [sessionId, navigate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Mejorar la experiencia móvil al cargar el componente
  useEffect(() => {
    // Habilitar scroll suave en iOS
    touchUtils.enableSmoothScroll();

    // Prevenir zoom en inputs
    const preventZoom = (e: TouchEvent) => touchUtils.preventZoom(e);
    document.addEventListener("touchstart", preventZoom, { passive: false });

    return () => {
      document.removeEventListener("touchstart", preventZoom);
    };
  }, []);

  // Scroll automático cuando aparece una nueva respuesta de Leia
  useEffect(() => {
    if (messages.length > 0 && messages[messages.length - 1].isLeia) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.id) {
        // Pequeño delay para asegurar que el DOM se ha actualizado
        setTimeout(() => {
          scrollToLeiaMessage(lastMessage.id!);
        }, 150);
      }
    }
  }, [messages, scrollToLeiaMessage]);

  // Scroll automático cuando el usuario envía un mensaje
  useEffect(() => {
    if (messages.length > 0 && !messages[messages.length - 1].isLeia) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.id) {
        // Pequeño delay para asegurar que el DOM se ha actualizado
        setTimeout(() => {
          scrollToLeiaMessage(lastMessage.id!);
        }, 100);
      }
    }
  }, [messages, scrollToLeiaMessage]);

  // Scroll automático melhorado para garantir que sempre mostramos a última mensagem
  const scrollToBottom = useCallback((smooth = true) => {
    if (chatMessagesRef.current) {
      const { scrollHeight, clientHeight } = chatMessagesRef.current;
      const maxScrollTop = scrollHeight - clientHeight;

      chatMessagesRef.current.scrollTo({
        top: maxScrollTop,
        behavior: smooth ? "smooth" : "auto"
      });
    }
  }, []);

  // Auto-scroll when new messages arrive
  useEffect(() => {
    if (messages.length > 0) {
      // Small timeout to ensure DOM is updated
      setTimeout(() => {
        scrollToBottom(true);
      }, 100);
    }
  }, [messages, scrollToBottom]);

  // Detectar si el usuario está arriba y hay mensajes nuevos
  useEffect(() => {
    const chatContainer = chatMessagesRef.current;
    if (!chatContainer) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = chatContainer;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;

      if (isNearBottom) {
        setShowScrollButton(false);
        setHasNewMessages(false);
      } else {
        setShowScrollButton(true);
      }
    };

    chatContainer.addEventListener("scroll", handleScroll);
    return () => chatContainer.removeEventListener("scroll", handleScroll);
  }, []);

  // Mostrar botón cuando hay mensajes nuevos y el usuario no está abajo
  useEffect(() => {
    if (messages.length > 0) {
      const chatContainer = chatMessagesRef.current;
      if (chatContainer) {
        const { scrollTop, scrollHeight, clientHeight } = chatContainer;
        const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;

        if (!isNearBottom) {
          setHasNewMessages(true);
          setShowScrollButton(true);
        }
      }
    }
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (configuration?.mode === "transcription") return;

    const messageText = newMessageText.trim();

    setNewMessageText("");

    if (inputRef.current) {
      inputRef.current.style.height = "auto";
    }
    const newMessage: Message = {
      text: messageText,
      timestamp: new Date(),
      isLeia: false,
      id: generateMessageId(),
    };

    setMessages((prev) => [...prev, newMessage]);
    setSendingMessage(true);
    // Auto-scroll disabled
    // scrollToBottom();

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_APP_BACKEND
        }/api/v1/interactions/${sessionId}/messages`,
        {
          message: messageText,
        }
      );

      if (response.status === 200) {
        const leiaMessage: Message = {
          text: response.data.message,
          timestamp: new Date(),
          isLeia: true,
          id: generateMessageId(),
        };

        setMessages((prev) => [...prev, leiaMessage]);
      }
    } catch (error) {
      setFailedMessage(messageText);
      setMessages((prev) => [
        ...prev,
        {
          text: "Esta mensagem está demorando mais que o normal.",
          timestamp: new Date(),
          isLeia: true,
          id: generateMessageId(),
        },
      ]);
    } finally {
      setSendingMessage(false);
      // Ensure we scroll to bottom after sending
      setTimeout(() => scrollToBottom(true), 100);
    }
  };

  const handleFinishConversation = async () => {
    if (!messages.length && configuration?.mode !== "transcription") return;
    setConcluding(true);
    if (configuration?.askSolution) {
      navigate("/edit");
    } else {
      try {
        const response = await axios.post(
          `${import.meta.env.VITE_APP_BACKEND
          }/api/v1/interactions/${sessionId}/finish`
        );

        if (response.status === 200) {
          const updatedSession = response.data;
          setSession(updatedSession);
          setShowSuccessModal(true);
        }
      } catch (error: any) {
        setLoadError(
          error.response?.data?.error || "Um erro inesperado ocorreu"
        );
      } finally {
        setConcluding(false);
      }
    }
  };

  useEffect(() => {
    if (session?.finishedAt && !showSuccessModal) {
      // Start countdown and redirect
      const timer = setInterval(() => {
        setRedirectingIn((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            navigate("/");
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [session, showSuccessModal, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="max-w-md p-6 bg-red-50 rounded-xl">
          <h1 className="text-2xl font-bold text-red-700 mb-2">
            Error loading the exercise
          </h1>
          <p className="text-red-600 mb-4">{loadError}</p>
          <p className="font-semibold text-red-700 mb-4">
            Try again or contact the person in charge
          </p>
          <button
            onClick={() => navigate("/")}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-white chat-container">
      {/* Meta viewport para móviles */}
      <meta
        name="viewport"
        content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"
      />

      {showInstructions && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full mx-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center px-6 py-4 border-b">
              <h2 className="text-xl font-semibold text-gray-900">
                Instruções
              </h2>
              <button
                onClick={() => setShowInstructions(false)}
                className="text-gray-400 hover:text-gray-500"
              >
                <svg
                  className="w-6 h-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
            <div className="px-6 py-4">
              <p className="text-gray-600">{exercise?.description}</p>
            </div>
            <div className="px-6 py-4 border-t flex justify-end">
              <button
                onClick={() => setShowInstructions(false)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Continuar Tarefa
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="flex justify-between items-center px-6 py-3 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10">
        <div className="flex items-center space-x-2.5">
          <div className="bg-primary/10 p-1.5 rounded-lg">
            <img
              src="/logo/leia_main_dark.png"
              alt="LEIA Logo"
              className="w-5 h-5 object-contain"
            />
          </div>
          <h1 className="text-base font-bold tracking-tight text-foreground">LEIA Workbench</h1>
        </div>
        <div className="flex gap-2.5">
          <button
            onClick={() => setShowInstructions(true)}
            className="px-3.5 py-1.5 text-sm font-medium text-muted-foreground border border-input bg-background rounded-md hover:bg-accent hover:text-accent-foreground transition-all flex items-center gap-1.5"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 opacity-70"
            >
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z"
                clipRule="evenodd"
              />
            </svg>
            <span className="hidden sm:inline">Instruções</span>
          </button>
          <button
            onClick={handleFinishConversation}
            disabled={
              concluding ||
              (!messages.length && configuration?.mode != "transcription")
            }
            className="px-4 py-1.5 text-sm font-bold text-primary-foreground bg-primary rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none transition-all flex items-center gap-2 shadow-sm"
          >
            {concluding ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></div>
                <span className="hidden sm:inline">Processando...</span>
              </>
            ) : (
              <>
                <span className="">
                  {configuration?.askSolution
                    ? "Ir para Editor"
                    : "Finalizar Sessão"}
                </span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Contenido principal - Layout depends on audio mode */}
      <main className="flex-1 relative flex overflow-hidden">
        {/* Audio Mode: Center Stage with 3D Avatar and Voice Indicator */}
        {audioMode === "audio" && (
          <VoiceCenterStage
            isLeiaSpeaking={realtimeAudio.isLeiaSpeaking}
            isConnected={realtimeAudio.isConnected}
            isMuted={realtimeAudio.isMuted}
            audioStream={realtimeAudio.leiaAudioStream}
            audioElement={realtimeAudio.audioElement}
            mediaStream={realtimeAudio.mediaStream}
            onToggleMute={realtimeAudio.toggleMute}
            onEndSession={handleFinishConversation}
            personaName={exercise?.description?.split('\n')[0]?.substring(0, 30) || "LEIA"}
          />
        )}

        {/* Chat Area - Full width in text mode, sidebar in audio mode */}
        <ChatSidebar
          isOpen={isSidebarOpen}
          onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
          isFullWidth={audioMode === "text"}
        >
          {configuration?.mode === "transcription" &&
            !configuration?.data?.messages &&
            configuration?.data?.link ? (
            /* Vista de transcripción externa */
            <div className="flex-1 flex items-center justify-center bg-background px-4">
              <div className="max-w-sm w-full bg-card border rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8 text-center animate-in fade-in zoom-in duration-300">
                <div className="mb-6">
                  <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-5 rotate-3">
                    <svg
                      className="w-8 h-8 text-primary"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </div>
                  <h2 className="text-xl font-bold text-foreground mb-2">
                    Exercício de Transcrição
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Este exercício está configurado para o modo de transcrição externa.
                  </p>
                </div>
                <button
                  onClick={() =>
                    window.open(
                      configuration.data.link,
                      "_blank",
                      "noopener,noreferrer"
                    )
                  }
                  className="w-full px-5 py-2.5 bg-primary text-primary-foreground font-bold rounded-xl hover:bg-primary/90 transition-all shadow-sm"
                >
                  Abrir Transcrição
                </button>
              </div>
            </div>
          ) : (
            /* Vista de chat normal */
            <div className="flex flex-col h-full bg-background">
              <div
                ref={chatMessagesRef}
                className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
              >
                {messages.map((msg, index) => (
                  <div
                    key={msg.id || index}
                    id={`message-${msg.id || index}`}
                    ref={
                      msg.isLeia && index === messages.length - 1
                        ? lastLeiaMessageRef
                        : null
                    }
                    className={`flex gap-3 ${msg.isLeia ? "flex-row" : "flex-row-reverse"
                      }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 border shadow-sm ${msg.isLeia ? "bg-card text-primary border-primary/20" : "bg-primary text-primary-foreground border-transparent"
                        }`}
                    >
                      {msg.isLeia ? (
                        <UserCircleIcon className="w-5 h-5" />
                      ) : (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          className="w-4 h-4"
                        >
                          <path d="M10 8a3 3 0 100-6 3 3 0 000 6zM3.465 14.493a1.23 1.23 0 00.41 1.412A9.957 9.957 0 0010 18c2.31 0 4.438-.784 6.131-2.1.43-.333.604-.903.408-1.41a7.002 7.002 0 00-13.074.003z" />
                        </svg>
                      )}
                    </div>
                    <div
                      className={`max-w-[75%] px-4 py-2.5 shadow-sm transition-all animate-in slide-in-from-bottom-2 duration-300 ${msg.isLeia
                        ? "bg-card border text-foreground rounded-2xl rounded-tl-none"
                        : "bg-primary text-primary-foreground rounded-2xl rounded-tr-none"
                        }`}
                    >
                      <p className="text-[14px] leading-relaxed whitespace-pre-wrap font-medium">
                        {msg.text}
                      </p>
                      {msg.isLeia &&
                        index === messages.length - 1 &&
                        failedMessage &&
                        msg.text.includes(
                          "Esta mensagem está demorando mais que o normal."
                        ) && (
                          <div className="mt-3 pt-3 border-t">
                            <button
                              onClick={retryFailedMessage}
                              disabled={retryingMessage}
                              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-secondary text-secondary-foreground rounded-lg hover:bg-secondary/80 transition-all border border-secondary"
                            >
                              {retryingMessage ? "Reentando..." : "Reenviar"}
                            </button>
                          </div>
                        )}
                    </div>
                  </div>
                ))}
                {sendingMessage && (
                  <div className="flex gap-3">
                    <div className="w-7 h-7 rounded-lg bg-card border border-primary/10 flex items-center justify-center flex-shrink-0 animate-pulse">
                      <UserCircleIcon className="w-5 h-5 text-primary opacity-50" />
                    </div>
                    <div className="bg-muted/30 border border-transparent rounded-2xl rounded-tl-none px-4 py-2.5">
                      <TypingAnimation />
                    </div>
                  </div>
                )}
              </div>

              {/* Input Area (dentro del Sidebar) */}
              {!(
                configuration?.mode === "transcription" &&
                !configuration?.data?.messages &&
                configuration?.data?.link
              ) && (
                  <div className="p-6 border-t bg-background relative chat-input-area">

                    <form onSubmit={handleSubmit} className="flex gap-2">
                      <div className="flex-1 relative">
                        <textarea
                          ref={inputRef}
                          value={newMessageText}
                          onChange={handleTextareaChange}
                          onKeyDown={handleKeyDown}
                          placeholder={audioMode === "audio" ? "Modo de áudio ativado" : "Mensagem..."}
                          className="w-full px-4 py-3 bg-muted/30 border border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm resize-none disabled:opacity-50"
                          style={{ minHeight: "44px", maxHeight: "120px" }}
                          disabled={audioMode === "audio"}
                          rows={1}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={audioMode === "audio" || !newMessageText.trim() || sendingMessage}
                        className="h-[44px] w-[44px] shrink-0 bg-primary text-primary-foreground rounded-xl flex items-center justify-center hover:bg-primary/90 transition-all shadow-sm active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
                          <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                        </svg>
                      </button>
                    </form>
                  </div>
                )}
            </div>
          )}
        </ChatSidebar>
      </main>

      {showSuccessModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full mx-4 shadow-xl">
            <div className="flex justify-between items-center px-6 py-4 border-b">
              <h2 className="text-xl font-semibold text-gray-900">
                Session Completed
              </h2>
              <button
                onClick={() => setShowSuccessModal(false)}
                className="text-gray-400 hover:text-gray-500"
              >
                <svg
                  className="w-6 h-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
            <div className="px-6 py-4">
              <div className="flex items-center justify-center mb-4">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-10 w-10 text-green-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
              </div>
              <h3 className="text-lg font-medium text-gray-900 text-center mb-2">
                Success!
              </h3>
              <p className="text-gray-600 text-center mb-4">
                {replication?.form
                  ? "Your session has been successfully completed. Please fill out the form to provide your feedback."
                  : "Your session has been successfully completed."}
              </p>
            </div>
            <div className="px-6 py-4 border-t flex justify-end gap-2">
              <button
                onClick={() => {
                  setShowSuccessModal(false);
                  navigate("/");
                }}
                className="px-4 py-1.5 text-sm font-medium text-gray-600 bg-white border border-gray-300 rounded-md hover:bg-gray-50 flex items-center gap-1.5"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                  />
                </svg>
                Home
              </button>
              {replication?.form &&
                (replication.form.startsWith("http://") ||
                  replication.form.startsWith("https://")) && (
                  <button
                    onClick={() => window.open(replication.form, "_blank")}
                    className="px-4 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 flex items-center gap-1.5"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                      />
                    </svg>
                    Open Form
                  </button>
                )}
            </div>
          </div>
        </div>
      )}

      {session?.finishedAt && !showSuccessModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full mx-4 shadow-xl">
            <div className="px-6 py-4">
              <div className="flex items-center justify-center mb-4">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-10 w-10 text-green-600"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
              </div>
              <h3 className="text-lg font-medium text-gray-900 text-center mb-2">
                Session Already Completed
              </h3>
              <p className="text-gray-600 text-center mb-4">
                This session has already been completed. You will be redirected
                to the home page in {redirectingIn} seconds.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Audio Controls are now integrated into VoiceCenterStage */}
    </div>
  );
};
