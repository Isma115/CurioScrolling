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
import { App } from "@capacitor/app";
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

const libraryPath = "curi/library.json";
const webLibraryKey = "curi-library";
const settingsPath = "curi/settings.json";
const webSettingsKey = "curi-settings";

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

async function readStoredMode(): Promise<ThemeMode | null> {
  try {
    const result = Capacitor.isNativePlatform()
      ? await Filesystem.readFile({
          path: settingsPath,
          directory: Directory.Data,
          encoding: Encoding.UTF8,
        })
      : { data: window.localStorage.getItem(webSettingsKey) ?? "" };
    if (!result.data) return null;
    const parsed = JSON.parse(String(result.data)) as { mode?: string };
    return parsed.mode === "dark" || parsed.mode === "light" ? parsed.mode : null;
  } catch {
    return null;
  }
}

async function writeStoredMode(mode: ThemeMode) {
  const data = JSON.stringify({ mode });
  if (Capacitor.isNativePlatform()) {
    await Filesystem.writeFile({
      path: settingsPath,
      directory: Directory.Data,
      data,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return;
  }
  window.localStorage.setItem(webSettingsKey, data);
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
    id: "gente-nueva",
    title: "Conocer gente nueva",
    accent: "mint",
    cover: "field-cover",
    items: [
      {
        id: "gente-01",
        type: "text",
        title: "",
        excerpt:
          "Empieza por lugares donde sea natural coincidir: una clase, un club, un voluntariado o un grupo que comparta una afición. Repetir el mismo lugar facilita que las conversaciones aparezcan sin forzarlas.",
        theme: "connection",
      },
      {
        id: "gente-02",
        type: "text",
        title: "",
        excerpt:
          "En vez de intentar impresionar, muestra curiosidad. Pregunta por algo concreto del lugar o de la actividad y escucha la respuesta completa; una conversación sencilla suele funcionar mejor que una presentación perfecta.",
        theme: "conversation",
      },
      {
        id: "gente-03",
        type: "text",
        title: "",
        excerpt:
          "Comparte también algo pequeño sobre ti: de dónde vienes, qué estás aprendiendo o qué plan te apetece hacer. Dar un poco de contexto ofrece a la otra persona un punto fácil desde el que continuar.",
        theme: "openness",
      },
      {
        id: "gente-04",
        type: "text",
        title: "",
        excerpt:
          "Si hay buena conexión, propón un plan breve y concreto: tomar un café después, volver la próxima semana o intercambiar contacto. Una invitación sencilla deja espacio para aceptar sin presión.",
        theme: "plan",
      },
      {
        id: "gente-05",
        type: "text",
        title: "",
        excerpt:
          "Mantén el contacto con un mensaje relacionado con lo que hablasteis. No hace falta escribir mucho: la constancia amable, el respeto por los tiempos y aceptar un no hacen que una relación nueva pueda crecer con naturalidad.",
        theme: "continuity",
      },
      {
        id: "gente-06",
        type: "text",
        title: "Cuando tienes poco tiempo",
        excerpt:
          "Si el trabajo y tus responsabilidades llenan la semana, no necesitas reservar una tarde entera. Elige una actividad fuera del trabajo que puedas repetir cada semana o cada quince días: una clase breve, un grupo de lectura, deporte, idiomas o un voluntariado puntual. La frecuencia crea oportunidades sin exigirte demasiado tiempo.",
        theme: "small-rhythm",
      },
      {
        id: "gente-07",
        type: "text",
        title: "Aprovecha los ratos que ya existen",
        excerpt:
          "Busca espacios que encajen con tu rutina fuera del trabajo: caminar por tu barrio, una cafetería, una biblioteca, un mercado, un gimnasio o una actividad cerca de casa. Llega unos minutos antes y quédate un poco después para saludar y conversar; la clave es coincidir varias veces, no conocer a alguien a toda prisa.",
        theme: "daily-rhythm",
      },
      {
        id: "gente-08",
        type: "text",
        title: "Haz invitaciones fáciles de sostener",
        excerpt:
          "Cuando alguien te caiga bien, propón algo compatible con una agenda llena: un café de 30 minutos, un paseo, una clase o una videollamada breve. Si no puede, concreta otra fecha o déjalo abierto sin presionar. Una relación puede crecer con encuentros cortos pero repetidos.",
        theme: "low-pressure",
      },
      {
        id: "gente-09",
        type: "text",
        title: "Protege tu energía",
        excerpt:
          "Empieza con un solo espacio social y una meta pequeña, como conversar con una persona nueva o aceptar un plan al mes. Escoge actividades que de verdad te interesen y que estén cerca; así conocer gente nueva se convierte en una parte realista de tu vida, no en otra obligación.",
        theme: "sustainable",
      },
      {
        id: "gente-video",
        type: "video",
        title: "7 maneras fáciles de hacer nuevos amigos",
        excerpt:
          "Ideas prácticas para iniciar conversaciones y construir vínculos con gente nueva.",
        source: "https://www.youtube.com/watch?v=Ln8Wx9MWyIE",
        theme: "video-friends",
      },
    ],
  },
  {
    id: "ciudad-nueva",
    title: "Cómo moverse fácilmente por una ciudad nueva",
    accent: "blue",
    cover: "atlas-cover",
    items: [
      {
        id: "ciudad-01",
        type: "text",
        title: "",
        excerpt:
          "Antes de salir, guarda un mapa de la zona y localiza tu alojamiento, una tienda básica y dos rutas de regreso. Lleva la dirección escrita o guardada sin conexión por si te quedas sin batería o cobertura.",
        theme: "orientation",
      },
      {
        id: "ciudad-02",
        type: "text",
        title: "",
        excerpt:
          "Durante los primeros trayectos, usa puntos reconocibles y no solo nombres de calles: una plaza, un puente o una estación. Caminar un tramo ayuda a entender las distancias y a construir un mapa mental más fiable.",
        theme: "landmarks",
      },
      {
        id: "ciudad-03",
        type: "text",
        title: "",
        excerpt:
          "Combina transporte según el trayecto: caminar para distancias cortas, transporte público para cruzar la ciudad y taxi o vehículo compartido cuando la hora, el equipaje o la seguridad lo aconsejen. Revisa horarios antes de salir.",
        theme: "transit",
      },
      {
        id: "ciudad-04",
        type: "text",
        title: "",
        excerpt:
          "Pregunta a personas de confianza por las zonas y costumbres locales. En estaciones y lugares concurridos mantén tus pertenencias delante, evita enseñar objetos de valor y sigue las indicaciones oficiales si algo no te resulta claro.",
        theme: "awareness",
      },
      {
        id: "ciudad-05",
        type: "text",
        title: "",
        excerpt:
          "Para volver sin estrés, calcula unos minutos extra y conserva una alternativa sencilla. Cuando llegues, anota qué ruta funcionó, dónde estaban las paradas y qué parte te confundió: la ciudad se vuelve familiar muy rápido.",
        theme: "return",
      },
      {
        id: "ciudad-video",
        type: "video",
        title: "Transporte público con Google Maps",
        excerpt:
          "Guía visual para planificar rutas, consultar horarios y combinar transportes en una ciudad nueva.",
        source: "https://www.youtube.com/watch?v=ONU2Bb3gpxI",
        theme: "video-maps",
      },
    ],
  },
  {
    id: "mantenimiento-coche",
    title: "Consejos básicos para mantener un coche",
    accent: "cobalt",
    cover: "night-cover",
    items: [
      {
        id: "coche-01",
        type: "text",
        title: "",
        excerpt:
          "Consulta el manual del vehículo y sigue su calendario de revisiones. El mantenimiento preventivo suele ser más barato y seguro que esperar a que aparezca una avería; si algo no te resulta familiar, pide ayuda a un profesional.",
        theme: "manual",
      },
      {
        id: "coche-02",
        type: "text",
        title: "",
        excerpt:
          "Comprueba con regularidad la presión y el desgaste de los neumáticos, siempre con los valores indicados por el fabricante. Revisa también que la rueda de repuesto o el kit antipinchazos estén disponibles.",
        theme: "tires",
      },
      {
        id: "coche-03",
        type: "text",
        title: "",
        excerpt:
          "Con el motor frío y el coche en una superficie plana, revisa el nivel de aceite según el procedimiento del manual. No abras el circuito del refrigerante cuando esté caliente; espera a que el motor se enfríe por completo.",
        theme: "fluids",
      },
      {
        id: "coche-04",
        type: "text",
        title: "",
        excerpt:
          "Observa los niveles y posibles fugas de limpiaparabrisas, frenos y otros fluidos que indique el manual. Una mancha nueva bajo el coche, un olor extraño o un nivel que baja repetidamente merece una revisión.",
        theme: "checks",
      },
      {
        id: "coche-05",
        type: "text",
        title: "",
        excerpt:
          "Prueba las luces, los limpiaparabrisas y el claxon de vez en cuando. Mantén limpios los cristales y comprueba que la batería esté bien sujeta; si aparecen corrosión, fallos eléctricos o arranques lentos, consulta antes de manipularla.",
        theme: "visibility",
      },
      {
        id: "coche-06",
        type: "text",
        title: "",
        excerpt:
          "Si se enciende un testigo rojo, sube la temperatura o notas un cambio brusco en frenos, dirección o motor, detente en un lugar seguro y busca asistencia. No sigas conduciendo solo para llegar a destino.",
        theme: "safety",
      },
      {
        id: "coche-video",
        type: "video",
        title: "Mecánica de coches: trucos y consejos",
        excerpt:
          "Vídeo introductorio de mecánica para acompañar las revisiones básicas del vehículo.",
        source: "https://www.youtube.com/watch?v=kYLCaF8oU7M",
        theme: "video-mechanics",
      },
    ],
  },
];

const legacyExampleCollectionIds = new Set(["campo", "atlas", "sobremesa", "madrugada"]);
const legacyExampleItemIds = new Set([
  "campo-texto",
  "campo-imagen",
  "campo-audio",
  "campo-video",
  "atlas-imagen",
  "atlas-texto",
  "atlas-audio",
  "sobremesa-texto",
  "sobremesa-video",
  "sobremesa-imagen",
  "madrugada-texto",
  "madrugada-audio",
  "madrugada-imagen",
  "madrugada-video",
]);

function removeLegacyExamples(collections: Collection[]) {
  return collections
    .map((collection) => {
      if (!legacyExampleCollectionIds.has(collection.id)) return collection;
      const remainingItems = collection.items.filter((item) => !legacyExampleItemIds.has(item.id));
      return remainingItems.length > 0 ? { ...collection, items: remainingItems } : null;
    })
    .filter((collection): collection is Collection => collection !== null);
}

function mergeDefaultCollections(collections: Collection[]) {
  const cleanedCollections = removeLegacyExamples(collections);
  const defaultsById = new Map(initialCollections.map((collection) => [collection.id, collection]));
  const mergedCollections = cleanedCollections.map((collection) => {
    const defaults = defaultsById.get(collection.id);
    if (!defaults) return collection;
    const existingItemIds = new Set(collection.items.map((item) => item.id));
    return {
      ...collection,
      items: [
        ...collection.items,
        ...defaults.items.filter((item) => !existingItemIds.has(item.id)),
      ],
    };
  });
  const existingIds = new Set(mergedCollections.map((collection) => collection.id));
  return [
    ...mergedCollections,
    ...initialCollections.filter((collection) => !existingIds.has(collection.id)),
  ];
}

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

function youtubeEmbedSource(source: string) {
  try {
    const url = new URL(source);
    const hostname = url.hostname.toLowerCase();
    let videoId = "";

    if (hostname === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] ?? "";
    } else if (hostname === "youtube.com" || hostname.endsWith(".youtube.com")) {
      if (url.pathname === "/watch") {
        videoId = url.searchParams.get("v") ?? "";
      } else if (url.pathname.startsWith("/embed/")) {
        videoId = url.pathname.split("/").filter(Boolean)[1] ?? "";
      }
    }

    return /^[A-Za-z0-9_-]{11}$/.test(videoId)
      ? `https://www.youtube.com/embed/${videoId}?rel=0`
      : null;
  } catch {
    return null;
  }
}

const textCardCharacterLimit = 280;

function lastSentenceBoundary(text: string, limit: number) {
  let boundary = -1;
  const end = Math.min(text.length, limit);
  for (let index = 0; index < end; index += 1) {
    if (!".!?…".includes(text[index] ?? "")) continue;
    let candidate = index + 1;
    while (candidate < text.length && "\"'»”)]}".includes(text[candidate] ?? "")) {
      candidate += 1;
    }
    if (candidate >= text.length || /\s/.test(text[candidate] ?? "")) boundary = candidate;
  }
  return boundary;
}

function splitLongParagraph(paragraph: string) {
  const chunks: string[] = [];
  let remaining = paragraph.trim();
  while (remaining.length > textCardCharacterLimit) {
    let cut = lastSentenceBoundary(remaining, textCardCharacterLimit);
    if (cut < Math.floor(textCardCharacterLimit * 0.55)) {
      cut = remaining.lastIndexOf(" ", textCardCharacterLimit);
    }
    if (cut <= 0) cut = textCardCharacterLimit;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

function splitTextIntoCards(text: string) {
  const paragraphs = text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n+/)
    .map((paragraph) => paragraph.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean);
  const cards: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    for (const chunk of splitLongParagraph(paragraph)) {
      if (!current) {
        current = chunk;
        continue;
      }
      const combined = `${current}\n\n${chunk}`;
      if (combined.length <= textCardCharacterLimit) {
        current = combined;
      } else {
        cards.push(current);
        current = chunk;
      }
    }
  }

  if (current) cards.push(current);
  return cards;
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

  const youtubeSource = item.type === "video" && item.source ? youtubeEmbedSource(item.source) : null;

  if (item.type === "video" && youtubeSource) {
    return (
      <div className="video-media youtube-media">
        <iframe
          src={youtubeSource}
          title={item.title || "Vídeo de YouTube"}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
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
  const [activeCollectionId, setActiveCollectionId] = useState("gente-nueva");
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
  const leftArrowTapTimer = useRef<number | null>(null);

  const activeCollection =
    collections.find((collection) => collection.id === activeCollectionId) ??
    collections[0];
  const activeItem = activeCollection.items[activeItemIndex] ?? activeCollection.items[0];
  const activeItemTitle = activeItem.title?.trim() ?? "";
  const hasActiveItemTitle = activeItemTitle.length > 0;
  const isEditing = editingItemId === activeItem.id;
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
      const [storedCollections, storedMode] = await Promise.all([
        readLibrary(),
        readStoredMode(),
      ]);
      if (cancelled) return;
      if (storedMode) setMode(storedMode);
      const collectionsToHydrate = mergeDefaultCollections(storedCollections ?? []);
      const hydratedCollections = await hydrateLibrary(collectionsToHydrate);
      if (cancelled) return;
      setCollections(hydratedCollections);
      const storedActiveCollection = hydratedCollections.find(
        (collection) => collection.id === "gente-nueva",
      );
      setActiveCollectionId(
        storedActiveCollection?.id ?? hydratedCollections[0]?.id ?? "gente-nueva",
      );
      setActiveItemIndex(0);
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

  useEffect(() => {
    if (!isLibraryReady) return;
    void writeStoredMode(mode).catch(() => undefined);
  }, [mode, isLibraryReady]);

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

  const exitApplication = async () => {
    if (Capacitor.isNativePlatform()) {
      await App.exitApp();
      return;
    }
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    window.close();
  };

  const handlePreviousArrow = () => {
    if (leftArrowTapTimer.current !== null) {
      window.clearTimeout(leftArrowTapTimer.current);
      leftArrowTapTimer.current = null;
      void exitApplication();
      return;
    }
    changeItem(-1);
    leftArrowTapTimer.current = window.setTimeout(() => {
      leftArrowTapTimer.current = null;
    }, 360);
  };

  const openTextSplitter = async () => {
    setImportType("text");
    setImportTitle("");
    try {
      const clipboardText = await navigator.clipboard.readText();
      setImportDescription(clipboardText.trim());
    } catch {
      setImportDescription("");
    }
    setIsImporterOpen(true);
  };

  const addContent = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const textCards = importType === "text" ? splitTextIntoCards(importDescription) : [];
    if (importType === "text" && textCards.length === 0) return;
    const newItems: ContentItem[] =
      importType === "text"
        ? textCards.map((excerpt, index) => ({
            id: `imported-${activeCollectionId}-${activeCollection.items.length + index + 1}`,
            type: "text",
            title: index === 0 ? importTitle.trim() : "",
            excerpt,
            theme: "imported",
          }))
        : [
            {
              id: `imported-${activeCollectionId}-${activeCollection.items.length + 1}`,
              type: importType,
              title: importTitle.trim(),
              excerpt: importDescription.trim(),
              source: importSource.trim() || undefined,
              theme: "imported",
            },
          ];
    const newIndex = activeCollection.items.length;
    setCollections((current) =>
      current.map((collection) =>
        collection.id === activeCollectionId
          ? { ...collection, items: [...collection.items, ...newItems] }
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
            <button
              className="upload-button paste-text-button"
              type="button"
              onClick={() => void openTextSplitter()}
              aria-label="Pegar texto"
              title="Pegar texto"
            >
              <span aria-hidden="true">≡</span>
              <span>Pegar texto</span>
            </button>
            <button
              className="edit-button"
              type="button"
              onClick={isEditing ? saveEditing : startEditing}
              aria-label={isEditing ? "Guardar" : "Editar"}
              title={isEditing ? "Guardar" : "Editar"}
            >
              <span aria-hidden="true">{isEditing ? "✓" : "✎"}</span>
            </button>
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
                        aria-label={activeItem.type === "text" ? "Texto" : "Descripción"}
                        placeholder={activeItem.type === "text" ? "Escribe aquí el contenido" : "Descripción (opcional)"}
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
              <button
                type="button"
                onClick={handlePreviousArrow}
                aria-label="Pieza anterior; doble toque para salir"
              >
                ←
              </button>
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
              <button
                className={`modal-submit ${importType === "text" ? "modal-submit-paste-text" : ""}`}
                type="submit"
                aria-label={importType === "text" ? "Pegar texto" : "Guardar"}
              >
                {importType === "text" && <span>Pegar texto</span>}
                <span>↗</span>
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
