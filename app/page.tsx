"use client";

/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */
/* eslint-disable jsx-a11y/no-noninteractive-tabindex */
/* eslint-disable jsx-a11y/no-static-element-interactions */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type TouchEvent as ReactTouchEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";

type ContentType = "text" | "image" | "video" | "audio";
type ThemeMode = "light" | "dark";
type TransitionAxis = "vertical" | "horizontal";

type ContentItem = {
  id: string;
  type: ContentType;
  title: string;
  excerpt: string;
  source?: string;
  localPath?: string;
  theme: string;
};

type Collection = {
  id: string;
  title: string;
  accent: string;
  cover: string;
  items: ContentItem[];
};

const sampleVideo =
  "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";
const sampleAudio =
  "https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3";
const libraryPath = "curi/library.json";
const webLibraryKey = "curi-library";

function mediaTypeFromFile(file: File): ContentType | null {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  return null;
}

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.split(",")[1] ?? result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("No se pudo leer el archivo"));
    reader.readAsDataURL(file);
  });
}

function storedMediaPath(file: File) {
  const extension = file.name.includes(".") ? `.${file.name.split(".").pop()}` : "";
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `curi/media/${Date.now()}-${randomPart}${extension.toLowerCase()}`;
}

function withoutRuntimeSource(item: ContentItem) {
  if (!item.localPath && !item.source?.startsWith("blob:")) return item;
  const persistedItem = { ...item };
  delete persistedItem.source;
  return persistedItem;
}

function serializableCollections(collections: Collection[]) {
  return collections.map((collection) => ({
    ...collection,
    items: collection.items.map(withoutRuntimeSource),
  }));
}

async function readLibrary() {
  try {
    const result = Capacitor.isNativePlatform()
      ? await Filesystem.readFile({
          path: libraryPath,
          directory: Directory.Data,
          encoding: Encoding.UTF8,
        })
      : { data: window.localStorage.getItem(webLibraryKey) ?? "" };
    if (!result.data) return null;
    const parsed = JSON.parse(String(result.data));
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as Collection[]) : null;
  } catch {
    return null;
  }
}

async function writeLibrary(collections: Collection[]) {
  const data = JSON.stringify(serializableCollections(collections));
  if (Capacitor.isNativePlatform()) {
    await Filesystem.writeFile({
      path: libraryPath,
      directory: Directory.Data,
      data,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return;
  }
  window.localStorage.setItem(webLibraryKey, data);
}

async function resolveStoredSource(localPath: string) {
  const result = await Filesystem.getUri({ path: localPath, directory: Directory.Data });
  return Capacitor.convertFileSrc(result.uri);
}

async function hydrateLibrary(collections: Collection[]) {
  return Promise.all(
    collections.map(async (collection) => ({
      ...collection,
      items: await Promise.all(
        collection.items.map(async (item) => {
          if (!item.localPath || !Capacitor.isNativePlatform()) return item;
          try {
            return { ...item, source: await resolveStoredSource(item.localPath) };
          } catch {
            return item;
          }
        }),
      ),
    })),
  );
}

const initialCollections: Collection[] = [
  {
    id: "campo",
    title: "Un día de campo",
    accent: "mint",
    cover: "field-cover",
    items: [
      {
        id: "campo-texto",
        type: "text",
        title: "El borde de la tarde",
        excerpt:
          "A las cinco, la sombra cruza la mesa y todo parece tener un poco más de tiempo. Guardé esa sensación para volver a ella cuando la ciudad acelere.",
        theme: "sunset",
      },
      {
        id: "campo-imagen",
        type: "image",
        title: "Donde termina el camino",
        excerpt: "La última curva, el aire limpio y una luz tranquila.",
        source:
          "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1400&q=85",
        theme: "horizon",
      },
      {
        id: "campo-audio",
        type: "audio",
        title: "El sonido de volver",
        excerpt: "Un pequeño paisaje sonoro para escuchar con los ojos cerrados.",
        source: sampleAudio,
        theme: "sound",
      },
      {
        id: "campo-video",
        type: "video",
        title: "Hierba moviéndose",
        excerpt: "No es una historia grande. Solo el viento haciendo su trabajo.",
        source: sampleVideo,
        theme: "grass",
      },
    ],
  },
  {
    id: "atlas",
    title: "Atlas doméstico",
    accent: "lilac",
    cover: "atlas-cover",
    items: [
      {
        id: "atlas-imagen",
        type: "image",
        title: "La taza azul",
        excerpt: "El objeto más usado de la estantería también guarda un mapa.",
        source:
          "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1400&q=85",
        theme: "blue",
      },
      {
        id: "atlas-texto",
        type: "text",
        title: "Manual para volver",
        excerpt:
          "Dejar las llaves siempre en el mismo cuenco. Abrir la ventana antes de hacer café. Llamar a alguien solo para escuchar su voz.",
        theme: "paper",
      },
      {
        id: "atlas-audio",
        type: "audio",
        title: "Notas de la cocina",
        excerpt: "Tres sonidos que hacen que una casa sea casa.",
        source: sampleAudio,
        theme: "cobalt",
      },
    ],
  },
  {
    id: "sobremesa",
    title: "Sobremesa",
    accent: "peach",
    cover: "table-cover",
    items: [
      {
        id: "sobremesa-texto",
        type: "text",
        title: "La pregunta que se queda",
        excerpt: "Hay preguntas que no piden una respuesta, solo una silla libre en la mesa.",
        theme: "peach",
      },
      {
        id: "sobremesa-video",
        type: "video",
        title: "Café para dos",
        excerpt: "Una escena corta, grabada desde la esquina de la mesa.",
        source: sampleVideo,
        theme: "coffee",
      },
      {
        id: "sobremesa-imagen",
        type: "image",
        title: "Después de la última palabra",
        excerpt: "El silencio también puede tener una temperatura.",
        source:
          "https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1400&q=85",
        theme: "warm",
      },
    ],
  },
  {
    id: "madrugada",
    title: "Madrugada lenta",
    accent: "gold",
    cover: "night-cover",
    items: [
      {
        id: "madrugada-texto",
        type: "text",
        title: "Las luces del pasillo",
        excerpt: "A veces la noche no quiere dormir; solo quiere que la acompañen un rato.",
        theme: "night",
      },
      {
        id: "madrugada-audio",
        type: "audio",
        title: "Frecuencia baja",
        excerpt: "Un audio breve para bajar el ritmo antes de cerrar el día.",
        source: sampleAudio,
        theme: "violet",
      },
      {
        id: "madrugada-imagen",
        type: "image",
        title: "La ventana encendida",
        excerpt: "Una sola ventana basta para que una calle no se sienta vacía.",
        source:
          "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1400&q=85",
        theme: "midnight",
      },
      {
        id: "madrugada-video",
        type: "video",
        title: "Antes del primer tren",
        excerpt: "La ciudad respira justo antes de volver a empezar.",
        source: sampleVideo,
        theme: "train",
      },
    ],
  },
];

const typeLabels: Record<ContentType, string> = {
  text: "Texto",
  image: "Imagen",
  video: "Vídeo",
  audio: "Audio",
};

function typeSymbol(type: ContentType) {
  if (type === "image") return "◫";
  if (type === "video") return "▷";
  if (type === "audio") return "◖";
  return "Aa";
}

function MediaBlock({ item }: { item: ContentItem }) {
  if (item.type === "text") {
    return (
      <div className="text-media">
        <p>{item.excerpt}</p>
      </div>
    );
  }

  if (item.type === "image" && item.source) {
    return (
      <figure className="image-media">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.source} alt={item.title} />
      </figure>
    );
  }

  if (item.type === "video" && item.source) {
    return (
      <div className="video-media">
        <video controls preload="metadata" src={item.source} aria-label={item.title}>
          <track kind="captions" src="/captions.vtt" srcLang="es" label="Español" />
        </video>
      </div>
    );
  }

  if (item.type === "audio" && item.source) {
    return (
      <div className="audio-media">
        <div className="audio-art" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <audio controls preload="metadata" src={item.source} aria-label={item.title}>
          <track kind="captions" src="/captions.vtt" srcLang="es" label="Español" />
        </audio>
      </div>
    );
  }

  return (
    <div className="empty-media" aria-hidden="true">
      <span>＋</span>
    </div>
  );
}

export default function Home() {
  const [collections, setCollections] = useState<Collection[]>(initialCollections);
  const [activeCollectionId, setActiveCollectionId] = useState("campo");
  const [activeItemIndex, setActiveItemIndex] = useState(0);
  const [mode, setMode] = useState<ThemeMode>("light");
  const [surfaceColors, setSurfaceColors] = useState<Record<ThemeMode, string>>({
    light: "#e3f0e7",
    dark: "#102542",
  });
  const [transitionDirection, setTransitionDirection] = useState<1 | -1 | null>(null);
  const [transitionAxis, setTransitionAxis] = useState<TransitionAxis | null>(null);
  const [search, setSearch] = useState("");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isImporterOpen, setIsImporterOpen] = useState(false);
  const [isSavingMedia, setIsSavingMedia] = useState(false);
  const [isLibraryReady, setIsLibraryReady] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftExcerpt, setDraftExcerpt] = useState("");
  const [importType, setImportType] = useState<ContentType>("text");
  const [importTitle, setImportTitle] = useState("");
  const [importSource, setImportSource] = useState("");
  const [importDescription, setImportDescription] = useState("");
  const readerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const isTransitioning = useRef(false);

  const activeCollection =
    collections.find((collection) => collection.id === activeCollectionId) ??
    collections[0];
  const activeItem = activeCollection.items[activeItemIndex] ?? activeCollection.items[0];
  const activeItemTitle = activeItem.title?.trim() ?? "";
  const hasActiveItemTitle = activeItemTitle.length > 0;
  const isEditing = editingItemId === activeItem.id && activeItem.type === "text";
  const surfaceColor = surfaceColors[mode];
  const readerStyle = { "--reader-surface": surfaceColor } as CSSProperties;
  const readerTransitionClass =
    transitionDirection === null || transitionAxis === null
      ? ""
      : transitionAxis === "horizontal"
        ? transitionDirection === 1
          ? "reader-slide-left"
          : "reader-slide-right"
        : transitionDirection === 1
          ? "reader-slide-up"
          : "reader-slide-down";

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const storedCollections = await readLibrary();
      if (cancelled) return;
      if (storedCollections) {
        const hydratedCollections = await hydrateLibrary(storedCollections);
        if (cancelled) return;
        setCollections(hydratedCollections);
        const storedActiveCollection = hydratedCollections.find(
          (collection) => collection.id === "campo",
        );
        setActiveCollectionId(storedActiveCollection?.id ?? hydratedCollections[0]?.id ?? "campo");
        setActiveItemIndex(0);
      }
      setIsLibraryReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isLibraryReady) return;
    void writeLibrary(collections).catch(() => undefined);
  }, [collections, isLibraryReady]);

  const filteredCollections = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return collections;
    return collections.filter((collection) =>
      [collection.title, ...collection.items.flatMap((item) => [item.title, item.excerpt])]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [collections, search]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape") {
        setIsImporterOpen(false);
        setIsSidebarOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const scrollReaderToTop = () => {
    readerRef.current?.scrollTo({ top: 0, behavior: "auto" });
  };

  const startReaderTransition = (direction: 1 | -1, axis: TransitionAxis = "vertical") => {
    if (isTransitioning.current) return false;
    isTransitioning.current = true;
    setTransitionDirection(direction);
    setTransitionAxis(axis);
    scrollReaderToTop();
    window.setTimeout(() => {
      isTransitioning.current = false;
      setTransitionDirection(null);
      setTransitionAxis(null);
    }, 520);
    return true;
  };

  const changeItem = (direction: 1 | -1, axis: TransitionAxis = "vertical") => {
    const itemCount = activeCollection.items.length;
    if (!itemCount) return;
    if (!startReaderTransition(direction, axis)) return;
    setEditingItemId(null);
    setActiveItemIndex((current) => (current + direction + itemCount) % itemCount);
  };

  const selectCollection = (id: string) => {
    if (id === activeCollectionId) {
      setIsSidebarOpen(false);
      return;
    }
    if (!startReaderTransition(1)) return;
    setActiveCollectionId(id);
    setActiveItemIndex(0);
    setEditingItemId(null);
    setIsSidebarOpen(false);
  };

  const startEditing = () => {
    if (activeItem.type !== "text") return;
    setDraftTitle(activeItem.title ?? "");
    setDraftExcerpt(activeItem.excerpt);
    setEditingItemId(activeItem.id);
    scrollReaderToTop();
  };

  const cancelEditing = () => {
    setEditingItemId(null);
    setDraftTitle("");
    setDraftExcerpt("");
  };

  const saveEditing = () => {
    if (!isEditing) return;
    setCollections((current) =>
      current.map((collection) => ({
        ...collection,
        items: collection.items.map((item) =>
          item.id === activeItem.id
            ? {
                ...item,
                title: draftTitle.trim(),
                excerpt: draftExcerpt.trim(),
              }
            : item,
        ),
      })),
    );
    cancelEditing();
  };

  const updateSurfaceColor = (color: string) => {
    setSurfaceColors((current) => ({ ...current, [mode]: color }));
  };

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const type = mediaTypeFromFile(file);
    if (!type) return;

    const objectUrl = URL.createObjectURL(file);
    let source = objectUrl;
    let localPath: string | undefined;
    setIsSavingMedia(true);

    try {
      if (Capacitor.isNativePlatform()) {
        localPath = storedMediaPath(file);
        await Filesystem.writeFile({
          path: localPath,
          directory: Directory.Data,
          data: await fileToBase64(file),
          recursive: true,
        });
        source = await resolveStoredSource(localPath);
        URL.revokeObjectURL(objectUrl);
      }

      const newItem: ContentItem = {
        id: `local-${activeCollectionId}-${file.name}-${file.lastModified}-${file.size}`,
        type,
        title: file.name.replace(/\.[^/.]+$/, "") || "Contenido",
        excerpt: "",
        source,
        localPath,
        theme: "imported",
      };
      const newIndex = activeCollection.items.length;
      startReaderTransition(1);
      setCollections((current) =>
        current.map((collection) =>
          collection.id === activeCollectionId
            ? { ...collection, items: [...collection.items, newItem] }
            : collection,
        ),
      );
      setActiveItemIndex(newIndex);
      setEditingItemId(null);
    } catch {
      URL.revokeObjectURL(objectUrl);
    } finally {
      setIsSavingMedia(false);
    }
  };

  const onReaderWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    const reader = readerRef.current;
    if (!reader) return;
    const isAtBottom = reader.scrollTop + reader.clientHeight >= reader.scrollHeight - 28;
    const isAtTop = reader.scrollTop <= 28;
    if ((event.deltaY > 0 && isAtBottom) || (event.deltaY < 0 && isAtTop)) {
      event.preventDefault();
      changeItem(event.deltaY > 0 ? 1 : -1);
    }
  };

  const onTouchStart = (event: ReactTouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    touchStartX.current = touch?.clientX ?? null;
    touchStartY.current = touch?.clientY ?? null;
  };

  const onTouchEnd = (event: ReactTouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const touch = event.changedTouches[0];
    const endX = touch?.clientX ?? touchStartX.current;
    const endY = touch?.clientY ?? touchStartY.current;
    const deltaX = touchStartX.current - endX;
    const deltaY = touchStartY.current - endY;
    const horizontalDistance = Math.abs(deltaX);
    const verticalDistance = Math.abs(deltaY);
    const isHorizontalSwipe = horizontalDistance > verticalDistance;
    const swipeDistance = Math.max(horizontalDistance, verticalDistance);
    touchStartX.current = null;
    touchStartY.current = null;
    if (swipeDistance <= 48) return;
    if (isHorizontalSwipe) {
      changeItem(deltaX > 0 ? 1 : -1, "horizontal");
      return;
    }
    changeItem(deltaY > 0 ? 1 : -1, "vertical");
  };

  const onTouchCancel = () => {
    touchStartX.current = null;
    touchStartY.current = null;
  };

  const onReaderKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown" || event.key === "PageDown") {
      event.preventDefault();
      changeItem(1);
    }
    if (event.key === "ArrowUp" || event.key === "PageUp") {
      event.preventDefault();
      changeItem(-1);
    }
  };

  const addContent = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
      const newItem: ContentItem = {
        id: `imported-${activeCollectionId}-${activeCollection.items.length + 1}`,
        type: importType,
        title: importTitle.trim(),
      excerpt: importDescription.trim(),
      source: importType === "text" ? undefined : importSource.trim() || undefined,
      theme: "imported",
    };
    const newIndex = activeCollection.items.length;
    setCollections((current) =>
      current.map((collection) =>
        collection.id === activeCollectionId
          ? { ...collection, items: [...collection.items, newItem] }
          : collection,
      ),
    );
    setActiveItemIndex(newIndex);
    setImportTitle("");
    setImportSource("");
    setImportDescription("");
    setEditingItemId(null);
    setIsImporterOpen(false);
    scrollReaderToTop();
  };

  return (
    <div className={`app-shell mode-${mode}`}>
      <div
        className={`drawer-backdrop ${isSidebarOpen ? "is-visible" : ""}`}
        onClick={() => setIsSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`side-drawer ${isSidebarOpen ? "is-open" : ""}`} aria-label="Biblioteca">
        <div className="drawer-head">
          <div className="brand-lockup" aria-label="Curi">
            <span className="brand-symbol" aria-hidden="true">◒</span>
            <span className="brand-name">curi</span>
          </div>
          <button
            className="icon-button drawer-close"
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Cerrar biblioteca"
          >
            ×
          </button>
        </div>

        <label className="search-field">
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input
            ref={searchRef}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Buscar en la biblioteca"
            placeholder="Buscar"
          />
        </label>

        <div className="collection-list">
          {filteredCollections.map((collection) => (
            <button
              className={`collection-card ${collection.id === activeCollectionId ? "is-active" : ""}`}
              key={collection.id}
              type="button"
              onClick={() => selectCollection(collection.id)}
              aria-label={collection.title}
            >
              <span className={`collection-art ${collection.cover}`} aria-hidden="true">
                <span className="art-orbit" />
                <span className="art-orbit art-orbit-two" />
                <span className="art-spark">✦</span>
              </span>
              <span className="collection-card-info">
                <strong>{collection.title}</strong>
              </span>
            </button>
          ))}
          {filteredCollections.length === 0 && <div className="empty-search" aria-hidden="true" />}
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-context">
            <button
              className="menu-button"
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Abrir biblioteca"
            >
              <span />
              <span />
            </button>
            <strong className="topbar-title">{activeCollection.title}</strong>
          </div>
          <div className="topbar-actions">
            <input
              ref={uploadInputRef}
              className="file-input"
              type="file"
              accept="image/*,video/*,audio/*"
              onChange={handleFileSelected}
              aria-label="Cargar contenido multimedia"
            />
            <button
              className="upload-button"
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              disabled={isSavingMedia}
              aria-busy={isSavingMedia}
            >
              <span aria-hidden="true">↥</span>
              <span>Cargar</span>
            </button>
            {activeItem.type === "text" && (
              <button
                className="edit-button"
                type="button"
                onClick={isEditing ? saveEditing : startEditing}
                aria-label={isEditing ? "Guardar" : "Editar"}
                title={isEditing ? "Guardar" : "Editar"}
              >
                <span aria-hidden="true">{isEditing ? "✓" : "✎"}</span>
              </button>
            )}
            <label className="color-picker" title="Color del contenido">
              <input
                type="color"
                value={surfaceColor}
                onChange={(event) => updateSurfaceColor(event.target.value)}
                aria-label="Color del contenido"
              />
            </label>
            <button
              className="theme-toggle"
              type="button"
              onClick={() => setMode((current) => (current === "light" ? "dark" : "light"))}
              aria-label={mode === "light" ? "Activar modo oscuro" : "Activar modo claro"}
            >
              {mode === "light" ? "◐" : "☼"}
            </button>
            <button
              className="add-button"
              type="button"
              onClick={() => setIsImporterOpen(true)}
              aria-label="Añadir contenido"
            >
              <span>＋</span>
            </button>
          </div>
        </header>

        <section className="reader-stage">
          <div className="reader-frame" style={readerStyle}>
            <div
              className="reader-scroll"
              ref={readerRef}
              tabIndex={0}
              onWheel={onReaderWheel}
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
              onTouchCancel={onTouchCancel}
              onKeyDown={onReaderKeyDown}
              aria-label="Lector de contenido"
            >
              {isEditing ? (
                <article className="reader-page" key={`edit-${activeItem.id}`}>
                  <div className="page-editor">
                    <div className="field-shell editor-title-field">
                      <span className="field-glyph" aria-hidden="true">A</span>
                      <input
                        value={draftTitle}
                        onChange={(event) => setDraftTitle(event.target.value)}
                        aria-label="Título"
                        placeholder="Título (opcional)"
                      />
                    </div>
                    <div className="field-shell field-shell-large">
                      <span className="field-glyph" aria-hidden="true">≡</span>
                      <textarea
                        value={draftExcerpt}
                        onChange={(event) => setDraftExcerpt(event.target.value)}
                        aria-label="Texto"
                        placeholder="Escribe aquí el contenido"
                        rows={8}
                      />
                    </div>
                    <div className="editor-actions">
                      <button type="button" onClick={cancelEditing} aria-label="Cancelar">×</button>
                      <button type="button" onClick={saveEditing} aria-label="Guardar">✓</button>
                    </div>
                  </div>
                </article>
              ) : (
                <article
                  className={`reader-page ${readerTransitionClass}`}
                  key={activeItem.id}
                >
                  <div className={`page-content-grid ${hasActiveItemTitle ? "" : "page-content-grid-no-title"}`}>
                    {(hasActiveItemTitle || (activeItem.type !== "text" && activeItem.excerpt)) && (
                      <div className="page-copy">
                        {hasActiveItemTitle && <h1>{activeItemTitle}</h1>}
                        {activeItem.type !== "text" && activeItem.excerpt && (
                          <p className="page-excerpt">{activeItem.excerpt}</p>
                        )}
                      </div>
                    )}
                    <div className="page-media">
                      <MediaBlock item={activeItem} />
                    </div>
                  </div>
                </article>
              )}
            </div>

            <div className="reader-controls">
              <button type="button" onClick={() => changeItem(-1)} aria-label="Pieza anterior">←</button>
              <button type="button" onClick={() => changeItem(1)} aria-label="Pieza siguiente">→</button>
            </div>
          </div>
        </section>
      </main>

      {isImporterOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setIsImporterOpen(false)}>
          <section
            className="import-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Añadir contenido"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div className="modal-mark" aria-hidden="true">＋</div>
              <button className="icon-button" type="button" onClick={() => setIsImporterOpen(false)} aria-label="Cerrar">×</button>
            </div>
            <div className="type-tabs" role="tablist" aria-label="Tipo de contenido">
              {(Object.keys(typeLabels) as ContentType[]).map((type) => (
                <button
                  key={type}
                  className={importType === type ? "is-selected" : ""}
                  type="button"
                  role="tab"
                  aria-label={typeLabels[type]}
                  aria-selected={importType === type}
                  onClick={() => setImportType(type)}
                >
                  {typeSymbol(type)}
                </button>
              ))}
            </div>
            <form onSubmit={addContent}>
              <div className="field-shell">
                <span className="field-glyph" aria-hidden="true">A</span>
                <input
                  value={importTitle}
                  onChange={(event) => setImportTitle(event.target.value)}
                  aria-label="Título"
                  placeholder="Título (opcional)"
                />
              </div>
              {importType === "text" ? (
                <div className="field-shell field-shell-large">
                  <span className="field-glyph" aria-hidden="true">≡</span>
                  <textarea
                    value={importDescription}
                    onChange={(event) => setImportDescription(event.target.value)}
                    aria-label="Texto"
                    placeholder="Escribe el contenido"
                    rows={5}
                  />
                </div>
              ) : (
                <>
                  <div className="field-shell">
                    <span className="field-glyph" aria-hidden="true">↗</span>
                    <input
                      value={importSource}
                      onChange={(event) => setImportSource(event.target.value)}
                      aria-label="URL del archivo"
                      placeholder="URL del archivo"
                    />
                  </div>
                  <div className="field-shell field-shell-large">
                    <span className="field-glyph" aria-hidden="true">≡</span>
                    <textarea
                      value={importDescription}
                      onChange={(event) => setImportDescription(event.target.value)}
                      aria-label="Descripción"
                      placeholder="Descripción opcional"
                      rows={3}
                    />
                  </div>
                </>
              )}
              <button className="modal-submit" type="submit" aria-label="Guardar">
                <span>↗</span>
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
