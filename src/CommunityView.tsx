import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownToLine,
  Check,
  ChevronDown,
  Heart,
  Image as ImageIcon,
  Maximize2,
  MessageCircle,
  Plus,
  Share2,
  X,
} from "lucide-react";
import "./community.css";

export interface CommunityArtwork {
  id: string;
  title: string;
  creator: string;
  brand: string;
  kind: string;
  ratio: string;
  style: string;
  thumbnail: string;
  likes: number;
  liked: boolean;
  description: string;
  createdAt: string;
  detailSummary: string;
}

export interface CommunityViewProps {
  items: CommunityArtwork[];
  projects: CommunityProjectOption[];
  onLike: (id: string) => void;
  onCopy: (item: CommunityArtwork) => void;
  onDownload: (item: CommunityArtwork) => void;
  onPublishProject: (projectId: string, trigger: HTMLButtonElement | null) => void;
}

export interface CommunityProjectOption {
  id: string;
  title: string;
  updated: string;
  kindLabel: string;
  versionCount: number;
}

type LocalComment = { id: number; text: string; createdAt: string };
type SortOrder = "latest" | "popular" | "oldest";
const sortOptions: { value: SortOrder; label: string }[] = [
  { value: "latest", label: "最新发布" },
  { value: "popular", label: "最多喜欢" },
  { value: "oldest", label: "最早发布" },
];

const kindLabels: Record<string, string> = {
  greeting: "品牌贺卡",
  sticker: "表情贴纸",
  redpacket: "红包封面",
  poster: "活动海报",
};

function kindLabel(kind: string) {
  return kindLabels[kind] ?? kind;
}

function dateLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "short", day: "numeric" }).format(date);
}

export function CommunityView({ items, projects, onLike, onCopy, onDownload, onPublishProject }: CommunityViewProps) {
  const [kindFilter, setKindFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("latest");
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [selected, setSelected] = useState<CommunityArtwork | null>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [commentsByArtwork, setCommentsByArtwork] = useState<Record<string, LocalComment[]>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [publishMenuOpen, setPublishMenuOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const sortMenuRef = useRef<HTMLDivElement>(null);
  const publishMenuRef = useRef<HTMLDivElement>(null);
  const publishMenuElementRef = useRef<HTMLDivElement>(null);
  const sortTriggerRef = useRef<HTMLButtonElement>(null);
  const publishTriggerRef = useRef<HTMLButtonElement>(null);
  const sortOptionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const publishOptionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const publishInitialFocusRef = useRef<"first" | "last">("first");
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const commentIdRef = useRef(0);

  const kinds = useMemo(() => [...new Set(items.map((item) => item.kind).filter(Boolean))], [items]);
  const visibleItems = useMemo(() => {
    const filtered = items.filter((item) => {
      return kindFilter === "all" || item.kind === kindFilter;
    });
    return [...filtered].sort((a, b) => {
      if (sortOrder === "popular") return b.likes - a.likes;
      const difference = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return sortOrder === "oldest" ? -difference : difference;
    });
  }, [items, kindFilter, sortOrder]);

  useEffect(() => {
    setSelected((current) => current ? items.find((item) => item.id === current.id) ?? current : null);
  }, [items]);

  useEffect(() => {
    if (!sortMenuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!sortMenuRef.current?.contains(event.target as Node)) setSortMenuOpen(false);
    };
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSortMenuOpen(false);
      sortTriggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [sortMenuOpen]);

  useEffect(() => {
    if (!publishMenuOpen) return;
    const focusFrame = window.requestAnimationFrame(() => {
      const enabledOptions = publishOptionRefs.current.filter((option): option is HTMLButtonElement => Boolean(option && !option.disabled));
      const initialOption = publishInitialFocusRef.current === "last" ? enabledOptions.at(-1) : enabledOptions[0];
      publishOptionRefs.current.forEach((option) => { if (option) option.tabIndex = -1; });
      if (initialOption) {
        initialOption.tabIndex = 0;
        initialOption.focus();
      } else {
        publishMenuElementRef.current?.focus();
      }
    });
    const closeOutside = (event: PointerEvent) => {
      if (!publishMenuRef.current?.contains(event.target as Node)) setPublishMenuOpen(false);
    };
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setPublishMenuOpen(false);
        publishTriggerRef.current?.focus();
      } else if (event.key === "Tab" && event.target instanceof Node && publishMenuRef.current?.contains(event.target)) {
        setPublishMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [publishMenuOpen]);

  useEffect(() => {
    if (!selected) return;
    lastFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusFrame = window.requestAnimationFrame(() => closeRef.current?.focus());
    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    document.addEventListener("keydown", handleEscape);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleEscape);
      lastFocusRef.current?.focus();
    };
  }, [selected]);

  useEffect(() => {
    setCommentDraft("");
  }, [selected?.id]);

  const handleCopy = (item: CommunityArtwork) => {
    onCopy(item);
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId((current) => (current === item.id ? null : current)), 1600);
  };

  const addComment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || !commentDraft.trim()) return;
    const comment: LocalComment = {
      id: ++commentIdRef.current,
      text: commentDraft.trim(),
      createdAt: new Date().toISOString(),
    };
    setCommentsByArtwork((current) => ({
      ...current,
      [selected.id]: [...(current[selected.id] ?? []), comment],
    }));
    setCommentDraft("");
  };

  const trapDialogFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const selectedComments = selected ? commentsByArtwork[selected.id] ?? [] : [];

  const focusSortOption = (index: number) => {
    window.requestAnimationFrame(() => sortOptionRefs.current[index]?.focus());
  };

  const openSortMenu = (index = sortOptions.findIndex((option) => option.value === sortOrder)) => {
    setSortMenuOpen(true);
    focusSortOption(Math.max(0, index));
  };

  const chooseSortOrder = (value: SortOrder) => {
    setSortOrder(value);
    setSortMenuOpen(false);
    window.requestAnimationFrame(() => sortTriggerRef.current?.focus());
  };

  const handleSortTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openSortMenu();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openSortMenu(sortOptions.length - 1);
    }
  };

  const handleSortOptionKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      focusSortOption((index + direction + sortOptions.length) % sortOptions.length);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      focusSortOption(event.key === "Home" ? 0 : sortOptions.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      chooseSortOrder(sortOptions[index].value);
    }
  };

  const openPublishMenu = (initialFocus: "first" | "last" = "first") => {
    publishInitialFocusRef.current = initialFocus;
    setPublishMenuOpen(true);
  };

  const handlePublishTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openPublishMenu("first");
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openPublishMenu("last");
    }
  };

  const handlePublishOptionKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const enabledOptions = publishOptionRefs.current.filter((option): option is HTMLButtonElement => Boolean(option && !option.disabled));
    if (!enabledOptions.length) return;
    const focusOption = (option: HTMLButtonElement) => {
      publishOptionRefs.current.forEach((candidate) => { if (candidate) candidate.tabIndex = -1; });
      option.tabIndex = 0;
      option.focus();
    };
    event.preventDefault();
    if (event.key === "Home") {
      focusOption(enabledOptions[0]);
      return;
    }
    if (event.key === "End") {
      focusOption(enabledOptions[enabledOptions.length - 1]);
      return;
    }
    const currentIndex = enabledOptions.indexOf(event.currentTarget);
    const direction = event.key === "ArrowDown" ? 1 : -1;
    focusOption(enabledOptions[(currentIndex + direction + enabledOptions.length) % enabledOptions.length]);
  };

  return (
    <section className="community-view" aria-label="灵感社区">
      <header className="community-heading">
        <div>
          <h1>灵感社区</h1>
        </div>
        <div className="community-heading-actions">
          <div className="community-count" aria-live="polite">
            <span>{visibleItems.length.toLocaleString("zh-CN")}</span> 件作品
          </div>
          <div className="community-publish-picker" ref={publishMenuRef}>
            <button
              ref={publishTriggerRef}
              type="button"
              className="community-publish-trigger"
              aria-haspopup="menu"
              aria-expanded={publishMenuOpen}
              aria-controls="community-publish-project-options"
              onClick={() => publishMenuOpen ? setPublishMenuOpen(false) : openPublishMenu()}
              onKeyDown={handlePublishTriggerKeyDown}
            >
              <Share2 size={15} aria-hidden="true" />
              <span>发布作品</span>
              <ChevronDown size={13} aria-hidden="true" />
            </button>
            {publishMenuOpen && <div ref={publishMenuElementRef} className="community-publish-menu" id="community-publish-project-options" role="menu" aria-label="选择历史项目发布" tabIndex={-1}>
              <div className="community-publish-menu-title">选择要发布的项目</div>
              {projects.length ? projects.map((project, index) => (
                <button
                  ref={(element) => { publishOptionRefs.current[index] = element; }}
                  key={project.id}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  disabled={!project.versionCount}
                  onClick={() => { setPublishMenuOpen(false); publishTriggerRef.current?.focus(); onPublishProject(project.id, publishTriggerRef.current); }}
                  onKeyDown={handlePublishOptionKeyDown}
                >
                  <span className="community-publish-project-title">{project.title}</span>
                  <small>{project.versionCount ? `${project.kindLabel} · ${project.versionCount} 个版本` : "暂无作品"} · {dateLabel(project.updated)}</small>
                </button>
              )) : <p>暂无可发布的项目</p>}
            </div>}
          </div>
        </div>
      </header>

      <section className="community-toolbar" aria-label="作品筛选">
        <div className="community-filters" role="group" aria-label="按作品类型筛选">
          <button
            className={`community-filter ${kindFilter === "all" ? "is-active" : ""}`}
            type="button"
            aria-pressed={kindFilter === "all"}
            onClick={() => setKindFilter("all")}
          >
            全部作品
          </button>
          {kinds.map((kind) => (
            <button
              className={`community-filter ${kindFilter === kind ? "is-active" : ""}`}
              type="button"
              key={kind}
              aria-pressed={kindFilter === kind}
              onClick={() => setKindFilter(kind)}
            >
              {kindLabel(kind)}
            </button>
          ))}
        </div>

        <div className="community-sort" role="group" aria-label="作品排序">
          <span className="community-sort-label">排序</span>
          <div className="community-sort-control" ref={sortMenuRef}>
            <button
              ref={sortTriggerRef}
              type="button"
              className="community-sort-trigger"
              aria-haspopup="listbox"
              aria-expanded={sortMenuOpen}
              aria-controls="community-sort-options"
              aria-label={`作品排序：${sortOptions.find((option) => option.value === sortOrder)?.label}`}
              onClick={() => sortMenuOpen ? setSortMenuOpen(false) : openSortMenu()}
              onKeyDown={handleSortTriggerKeyDown}
            >
              <span>{sortOptions.find((option) => option.value === sortOrder)?.label}</span>
              <ChevronDown aria-hidden="true" size={14} />
            </button>
            {sortMenuOpen && (
              <div className="community-sort-menu" id="community-sort-options" role="listbox" aria-label="作品排序选项">
                {sortOptions.map((option, index) => (
                  <button
                    ref={(element) => { sortOptionRefs.current[index] = element; }}
                    type="button"
                    role="option"
                    aria-selected={sortOrder === option.value}
                    className={`community-sort-option ${sortOrder === option.value ? "is-active" : ""}`}
                    key={option.value}
                    onClick={() => chooseSortOrder(option.value)}
                    onKeyDown={(event) => handleSortOptionKeyDown(event, index)}
                  >
                    <span>{option.label}</span>
                    {sortOrder === option.value && <Check size={14} aria-hidden="true" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {visibleItems.length ? (
        <section className="community-grid" aria-label="社区作品">
          {visibleItems.map((item) => (
            <article className="community-card" key={item.id}>
              <button
                className="community-card-art"
                type="button"
                onClick={() => setSelected(item)}
                aria-label={`查看作品：${item.title}`}
              >
                <img src={item.thumbnail} alt={`${item.title}作品预览`} loading="lazy" />
                <span className="community-card-open"><Maximize2 size={14} aria-hidden="true" /> 查看作品</span>
              </button>
              <div className="community-card-body">
                <div className="community-card-title-row">
                  <button className="community-card-title" type="button" onClick={() => setSelected(item)}>
                    {item.title}
                  </button>
                  <span className="community-card-ratio">{item.ratio}</span>
                </div>
                <div className="community-card-footer">
                  <span className="community-creator" title={item.creator}>{item.creator}</span>
                  <div className="community-card-actions">
                    <button
                      className={`community-like ${item.liked ? "is-liked" : ""}`}
                      type="button"
                      aria-label={`${item.liked ? "取消喜欢" : "喜欢"} ${item.title}，${item.likes} 个喜欢`}
                      aria-pressed={item.liked}
                      onClick={() => onLike(item.id)}
                    >
                      <Heart size={15} aria-hidden="true" fill={item.liked ? "currentColor" : "none"} />
                      <span>{item.likes.toLocaleString("zh-CN")}</span>
                    </button>
                    <button className="community-copy" type="button" aria-label={`复制“${item.title}”到我的 Canvas`} onClick={() => handleCopy(item)}>
                      {copiedId === item.id ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                      {copiedId === item.id ? "已复制" : "复制到 Canvas"}
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </section>
      ) : (
        <section className="community-empty" aria-live="polite">
          <div className="community-empty-icon"><ImageIcon size={22} aria-hidden="true" /></div>
          <h2>{items.length ? "暂时没有这类作品" : "社区作品即将呈现"}</h2>
          <p>{items.length ? "试试其他作品类型。" : "作品发布后，会在这里与大家见面。"}</p>
          {items.length > 0 && kindFilter !== "all" && (
            <button type="button" className="community-reset" onClick={() => setKindFilter("all")}>
              查看全部作品
            </button>
          )}
        </section>
      )}

      {selected && createPortal(
        <div className="community-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <div
            className="community-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="community-modal-title"
            ref={dialogRef}
            onKeyDown={trapDialogFocus}
          >
            <div className="community-modal-art-panel">
              <div className="community-modal-art-stage">
                <img src={selected.thumbnail} alt={`${selected.title}大图`} />
              </div>
            </div>

            <aside className="community-modal-info">
              <div className="community-modal-topline">
                <div className="community-modal-tools" aria-label="作品操作">
                  <button className="community-icon-action" type="button" onClick={() => onDownload(selected)} aria-label={`下载${selected.title}`}>
                    <ArrowDownToLine size={16} aria-hidden="true" />
                  </button>
                  <button ref={closeRef} className="community-icon-action" type="button" onClick={() => setSelected(null)} aria-label="关闭作品详情">
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <h2 id="community-modal-title">{selected.title}</h2>
              <div className="community-author-row">
                <span className="community-avatar" aria-hidden="true">{selected.creator.slice(0, 1) || "创"}</span>
                <span className="community-author-name">{selected.creator}</span>
                <span className="community-published">{dateLabel(selected.createdAt)}</span>
              </div>

              <div className="community-detail-tags">
                <span>{kindLabel(selected.kind)}</span>
                <span>{selected.style}</span>
                <span>{selected.ratio}</span>
              </div>

              <div className="community-modal-actions">
                <button
                  className={`community-modal-like ${selected.liked ? "is-liked" : ""}`}
                  type="button"
                  aria-label={`${selected.liked ? "取消喜欢" : "喜欢"} ${selected.title}，${selected.likes} 个喜欢`}
                  aria-pressed={selected.liked}
                  onClick={() => onLike(selected.id)}
                >
                  <Heart size={16} aria-hidden="true" fill={selected.liked ? "currentColor" : "none"} />
                  <span>{selected.likes.toLocaleString("zh-CN")}</span>
                </button>
                <button className="community-modal-copy" type="button" onClick={() => handleCopy(selected)}>
                  {copiedId === selected.id ? <Check size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
                  {copiedId === selected.id ? "已复制到 Canvas" : "复制到我的 Canvas"}
                </button>
              </div>

              <section className="community-comments" aria-labelledby="community-comments-title">
                <h3 id="community-comments-title"><MessageCircle size={16} aria-hidden="true" /> 评论 <span>{selectedComments.length}</span></h3>
                <div className="community-comment-list" aria-live="polite">
                  {selectedComments.length ? selectedComments.map((comment) => (
                    <article className="community-comment" key={comment.id}>
                      <span className="community-avatar community-comment-avatar" aria-hidden="true">我</span>
                      <div><p>{comment.text}</p><time dateTime={comment.createdAt}>刚刚</time></div>
                    </article>
                  )) : <p className="community-no-comments">还没有评论，留下第一条想法吧。</p>}
                </div>
                <form className="community-comment-form" onSubmit={addComment}>
                  <label className="community-sr-only" htmlFor="community-comment-input">写一条评论</label>
                  <textarea
                    id="community-comment-input"
                    value={commentDraft}
                    onChange={(event) => setCommentDraft(event.target.value)}
                    placeholder="写下你的想法…"
                    rows={2}
                    maxLength={300}
                  />
                  <button type="submit" disabled={!commentDraft.trim()}>发送</button>
                </form>
              </section>
            </aside>
          </div>
        </div>,
        document.body,
      )}
    </section>
  );
}
