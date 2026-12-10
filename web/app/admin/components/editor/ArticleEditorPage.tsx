'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AdminApi, type ArticleReviewMeta } from '@/lib/admin/admin-api';
import { sanitizeRichTextHtml } from '@/lib/richtext/sanitize';
import { CmsRichTextEditor, type CmsRichTextEditorHandle } from './CmsRichTextEditor';
import type { AdminScope, Channel } from '../lists/types';

type ArticleStatus = 'draft' | 'published' | 'archived';
type MessageState = {
  text: string;
  type?: 'success' | 'error' | 'info';
};

type ArticleEditorRow = {
  id?: string;
  title?: string;
  subtitle?: string;
  summary?: string;
  main_channel?: Channel | string | null;
  main_channels?: Array<Channel | string>;
  status?: ArticleStatus | string;
  source?: string;
  author?: string;
  publish_at?: string;
  content?: string;
  is_top?: boolean;
  is_home_recommend?: boolean;
  sort?: number;
  cover?: string | { id?: string } | null;
  attachments?: Array<{
    title?: string;
    file?: string | { id?: string; filename_download?: string } | null;
    directus_files_id?: string | { id?: string; filename_download?: string } | null;
    file_id?: string | null;
  }>;
};

type UploadPayload = {
  id?: string;
  filename?: string;
  preview_url?: string;
  asset_url?: string;
};

type AttachmentItem = {
  id: string;
  title: string;
  file: string;
  filename: string;
  url: string;
};

type ChannelTreeNode = { channel: Channel; selectable: boolean; children: ChannelTreeNode[] };

const getSelectableBranchIds = (node: ChannelTreeNode): string[] => [
  ...(node.selectable ? [String(node.channel.id)] : []),
  ...node.children.flatMap((child) => getSelectableBranchIds(child)),
];

const renderChannelTreeNode = (
  node: ChannelTreeNode,
  selectedChannelIds: string[],
  expandedChannelIds: Set<string>,
  disabled: boolean,
  onToggle: (node: ChannelTreeNode, checked: boolean) => void,
  onToggleExpanded: (channelId: string) => void,
): ReactNode => {
  const channelId = String(node.channel.id);
  const branchIds = getSelectableBranchIds(node);
  const selectedCount = branchIds.filter((id) => selectedChannelIds.includes(id)).length;
  const checked = branchIds.length > 0 && selectedCount === branchIds.length;
  const indeterminate = selectedCount > 0 && selectedCount < branchIds.length;
  const expanded = expandedChannelIds.has(channelId);
  const label = node.channel.name || node.channel.slug || channelId;
  return (
    <li className={`channel-tree-node${node.selectable ? '' : ' is-structural'}`} key={channelId}>
      <div className="channel-tree-row">
        {node.children.length ? (
          <button
            className="channel-tree-expand"
            type="button"
            aria-label={`${expanded ? '折叠' : '展开'}${label}`}
            aria-expanded={expanded}
            disabled={disabled}
            onClick={() => onToggleExpanded(channelId)}
          >
            {expanded ? '−' : '+'}
          </button>
        ) : <span className="channel-tree-expand-placeholder" aria-hidden="true" />}
        <label className="channel-tree-option">
          <span className="channel-tree-label">{label}</span>
          <input
            type="checkbox"
            checked={checked}
            ref={(element) => {
              if (element) element.indeterminate = indeterminate;
            }}
            disabled={disabled || (!node.selectable && !node.children.length)}
            onChange={(event) => onToggle(node, event.target.checked)}
          />
        </label>
      </div>
      {node.children.length && expanded ? (
        <ul className="channel-tree-list">
          {node.children.map((child) => renderChannelTreeNode(child, selectedChannelIds, expandedChannelIds, disabled, onToggle, onToggleExpanded))}
        </ul>
      ) : null}
    </li>
  );
};

type EditorApi = CmsRichTextEditorHandle;
const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const allowedAttachmentTypes = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];
const allowedAttachmentExtensions = ['pdf', 'doc', 'docx', 'xls', 'xlsx'];
const maxUploadBytes = 50 * 1024 * 1024;
const channelParentId = (channel: Channel) => typeof channel.parent === 'string' ? channel.parent : channel.parent?.id || '';

const getCoverId = (cover: ArticleEditorRow['cover']) => {
  if (!cover) return '';
  if (typeof cover === 'object') return cover.id || '';
  return cover;
};

const toLocalDateTime = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
};

const fromLocalDateTime = (value: string) => {
  if (!value) return new Date().toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
};

const validateImageFile = (file?: File | null, label = '图片') => {
  if (!file) return `请选择${label}。`;
  if (!allowedImageTypes.includes(file.type)) return `${label}仅支持 JPG、PNG、WEBP。`;
  if (file.size > maxUploadBytes) return `${label}不能超过 50MB。`;
  return '';
};

const normalizeStatus = (value?: string): ArticleStatus => {
  if (value === 'published' || value === 'archived') return value;
  return 'draft';
};

const normalizeAttachmentEntries = (value: ArticleEditorRow['attachments']): AttachmentItem[] => {
  if (!Array.isArray(value)) return [];
  const items = value
    .map((entry, index) => {
      if (!entry || typeof entry !== 'object') return null;
      const rawFile = entry.file ?? entry.directus_files_id ?? entry.file_id;
      const file = typeof rawFile === 'string'
        ? rawFile
        : rawFile && typeof rawFile === 'object' && rawFile.id
          ? rawFile.id
          : '';
      if (!file) return null;
      const filename = rawFile && typeof rawFile === 'object' ? rawFile.filename_download || '' : '';
      return {
        id: `${file}-${index}`,
        title: entry.title || filename || `附件${index + 1}`,
        file,
        filename,
        url: `/admin-api/assets/${encodeURIComponent(file)}`,
      };
    });
  return items.filter((item): item is AttachmentItem => item !== null);
};

const validateAttachmentFile = (file?: File | null) => {
  if (!file) return '请选择附件文件。';
  const extension = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() || '' : '';
  if (!allowedAttachmentTypes.includes(file.type) && !allowedAttachmentExtensions.includes(extension)) {
    return '附件仅支持 PDF、Word、Excel 文件。';
  }
  if (file.size > maxUploadBytes) return '附件不能超过 50MB。';
  return '';
};

const emptyArticle = (): ArticleEditorRow => ({
  title: '',
  subtitle: '',
  summary: '',
  main_channel: '',
  main_channels: [],
  status: 'draft',
  source: '',
  author: '',
  publish_at: '',
  content: '',
  is_top: false,
  is_home_recommend: false,
  sort: 0,
  cover: '',
});

const emptyReviewMeta = (): ArticleReviewMeta => ({
  firstReviewer: '',
  secondReviewer: '',
  thirdReviewer: '',
  publisher: '',
});

export function ArticleEditorPage({ scope }: { scope: AdminScope }) {
  const isNotice = scope === 'notice';
  const [articleId, setArticleId] = useState('');
  const [channelSlug, setChannelSlug] = useState('');
  const [form, setForm] = useState<ArticleEditorRow>(() => emptyArticle());
  const [reviewMeta, setReviewMeta] = useState<ArticleReviewMeta>(() => emptyReviewMeta());
  const [channels, setChannels] = useState<Channel[]>([]);
  const [navigationChannels, setNavigationChannels] = useState<Channel[]>([]);
  const [coverPreview, setCoverPreview] = useState('');
  const [message, setMessage] = useState<MessageState | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isChannelPickerOpen, setIsChannelPickerOpen] = useState(false);
  const [expandedChannelIds, setExpandedChannelIds] = useState<Set<string>>(() => new Set());
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [editorFallback, setEditorFallback] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [draggingAttachmentId, setDraggingAttachmentId] = useState('');
  const [dragOverAttachmentId, setDragOverAttachmentId] = useState('');
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importText, setImportText] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importHint, setImportHint] = useState('');
  const importWordInputRef = useRef<HTMLInputElement>(null);
  const importHtmlInputRef = useRef<HTMLInputElement>(null);
  const importMdInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<EditorApi | null>(null);
  const channelPickerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef('');
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement | null>(null);
  const contentAttachmentInputRef = useRef<HTMLInputElement | null>(null);

  const copy = useMemo(() => ({
    eyebrow: isNotice ? 'Notice Editor' : 'Article Editor',
    createTitle: isNotice ? '新增公示公告' : '新增新闻',
    editTitle: isNotice ? '编辑公示公告' : '编辑新闻',
    listHref: `${isNotice ? '/admin/notice-articles' : '/admin/articles'}${channelSlug ? `?channel=${encodeURIComponent(channelSlug)}` : ''}`,
    categoryHref: isNotice ? '/admin/notice-categories' : '/admin/categories',
    saveText: isNotice ? '公示公告已保存。' : '新闻已保存。',
    publishText: isNotice ? '公示公告已发布。' : '新闻已发布。',
    archiveText: isNotice ? '公示公告已归档。' : '新闻已归档。',
    coverHelp: isNotice ? '上传成功后会写入公示公告 cover 字段，文件保存在 Directus File Library。' : '上传成功后会写入文章 cover 字段，文件保存在 Directus File Library。',
    coverAlt: isNotice ? '公示公告封面预览' : '新闻封面预览',
    attachmentHelp: isNotice ? '支持上传 PDF、Word、Excel 作为公告附件，前台详情页可下载查看。' : '支持上传 PDF、Word、Excel 作为新闻附件，前台详情页可下载查看。',
  }), [isNotice, channelSlug]);

  const selectedChannelIds = useMemo(() => (form.main_channels || [])
    .map((channel) => typeof channel === 'object' ? channel.id : channel)
    .filter(Boolean), [form.main_channels]);

  const selectedChannels = useMemo(() => selectedChannelIds.map((channelId) => (
    channels.find((channel) => String(channel.id) === String(channelId))
    || { id: channelId, name: channelId }
  )), [channels, selectedChannelIds]);

  const channelTree = useMemo(() => {
    const rowsById = new Map<string, Channel>();
    navigationChannels.forEach((channel) => rowsById.set(String(channel.id), channel));
    channels.forEach((channel) => {
      if (!rowsById.has(String(channel.id))) rowsById.set(String(channel.id), channel);
    });
    const rows = [...rowsById.values()];
    const selectableIds = new Set(channels.map((channel) => String(channel.id)));
    const visibleIds = new Set(selectableIds);
    selectableIds.forEach((id) => {
      let cursor = rowsById.get(id);
      const visited = new Set([id]);
      while (cursor) {
        const parent = channelParentId(cursor);
        if (!parent || visited.has(parent)) break;
        visited.add(parent);
        visibleIds.add(parent);
        cursor = rowsById.get(parent);
      }
    });
    const childrenByParent = new Map<string, Channel[]>();
    rows.forEach((channel) => {
      const parent = channelParentId(channel);
      const siblings = childrenByParent.get(parent) || [];
      siblings.push(channel);
      childrenByParent.set(parent, siblings);
    });
    const visited = new Set<string>();
    const buildNode = (channel: Channel): ChannelTreeNode | null => {
      const id = String(channel.id);
      if (visited.has(id) || !visibleIds.has(id)) return null;
      visited.add(id);
      return {
        channel,
        selectable: selectableIds.has(id),
        children: (childrenByParent.get(id) || []).flatMap((child) => {
          const node = buildNode(child);
          return node ? [node] : [];
        }),
      };
    };
    const roots = rows.filter((channel) => {
      const parent = channelParentId(channel);
      return !parent || !rowsById.has(parent);
    });
    const tree = roots.flatMap((channel) => {
      const node = buildNode(channel);
      return node ? [node] : [];
    });
    rows.filter((channel) => visibleIds.has(String(channel.id))).forEach((channel) => {
      const node = buildNode(channel);
      if (node) tree.push(node);
    });
    return tree;
  }, [channels, navigationChannels]);

  const setField = (field: keyof ArticleEditorRow, value: string | boolean | number) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const setReviewField = (field: keyof ArticleReviewMeta, value: string) => {
    setReviewMeta((prev) => ({ ...prev, [field]: value }));
  };

  const setChannelIds = (channelIds: string[]) => {
    const uniqueChannelIds = [...new Set(channelIds)];
    setForm((prev) => ({ ...prev, main_channel: uniqueChannelIds[0] || '', main_channels: uniqueChannelIds }));
  };

  const toggleChannelBranch = (node: ChannelTreeNode, checked: boolean) => {
    const branchIds = getSelectableBranchIds(node);
    if (!branchIds.length) return;
    const branchIdSet = new Set(branchIds);
    setChannelIds(checked
      ? [...selectedChannelIds, ...branchIds]
      : selectedChannelIds.filter((id) => !branchIdSet.has(id)));
  };

  const toggleChannelExpanded = (channelId: string) => {
    setExpandedChannelIds((current) => {
      const next = new Set(current);
      if (next.has(channelId)) next.delete(channelId);
      else next.add(channelId);
      return next;
    });
  };

  const getEditorContent = () => {
    if (editorRef.current) {
      const html = editorRef.current.getHtml();
      contentRef.current = html;
      return html;
    }
    return contentRef.current || form.content || '';
  };

  const uploadInlineImageToUrl = async (file: File) => {
    const error = validateImageFile(file, '正文图片');
    if (error) throw new Error(error);
    const formData = new FormData();
    formData.append('file', file);
    const result = await AdminApi.uploadFile(formData);
    const uploaded = (result.data || {}) as UploadPayload;
    if (!uploaded.id) throw new Error('上传成功但未返回文件信息。');
    return {
      id: uploaded.id,
      filename: uploaded.filename || file.name,
      url: uploaded.preview_url || uploaded.asset_url || `/admin-api/assets/${encodeURIComponent(uploaded.id)}`,
    };
  };

  const insertHtmlIntoEditor = (html: string) => {
    const editor = editorRef.current as unknown as { insertHtml?: (value: string) => void };
    if (editor?.insertHtml) {
      editor.insertHtml(html);
      return;
    }
    const current = getEditorContent();
    const nextHtml = `${current || '<p><br></p>'}${html}`;
    setEditorHtml(nextHtml);
  };

  const appendImportedHtml = (rawHtml: string, label: string) => {
    const sanitized = sanitizeRichTextHtml(rawHtml || '').html;
    if (!sanitized.trim() || (!/<img/i.test(sanitized) && !sanitized.replace(/<[^>]*>/g, '').trim())) {
      setImportHint(`${label}未解析到可导入的正文内容。`);
      return false;
    }
    insertHtmlIntoEditor(sanitized);
    setImportHint(`${label}已插入正文末尾，可在编辑器中继续调整。`);
    return true;
  };

  const importFromUrl = async () => {
    const url = importUrl.trim();
    if (!/^https?:\/\//i.test(url)) {
      setImportHint('请输入以 http:// 或 https:// 开头的文章链接。');
      return;
    }
    setIsImporting(true);
    setImportHint('正在抓取文章...');
    try {
      const result = await AdminApi.importArticleUrl(url);
      const title = result.data?.title || '';
      if (title && !form.title?.trim()) setField('title', title);
      if (appendImportedHtml(result.data?.html || '', '链接文章')) {
        setImportHint(`链接文章已导入${title ? `（标题：${title}）` : ''}。`);
      }
    } catch (error) {
      setImportHint(error instanceof Error ? error.message : '链接抓取失败。');
    } finally {
      setIsImporting(false);
    }
  };

  const importWordFile = async (file?: File | null) => {
    if (!file) return;
    setIsImporting(true);
    setImportHint('正在解析 Word 并上传文中图片...');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const result = await AdminApi.importArticleWord(formData);
      const images = result.data?.images || 0;
      if (appendImportedHtml(result.data?.html || '', 'Word 文档')) {
        setImportHint(`Word 文档已导入，文中 ${images} 张图片已自动上传。`);
      }
    } catch (error) {
      setImportHint(error instanceof Error ? error.message : 'Word 解析失败。');
    } finally {
      setIsImporting(false);
      if (importWordInputRef.current) importWordInputRef.current.value = '';
    }
  };

  const importHtmlFile = async (file?: File | null) => {
    if (!file) return;
    try {
      appendImportedHtml(await file.text(), 'HTML 文件');
    } finally {
      if (importHtmlInputRef.current) importHtmlInputRef.current.value = '';
    }
  };

  const importMarkdownFile = async (file?: File | null) => {
    if (!file) return;
    try {
      const { marked } = await import('marked');
      const html = await marked.parse(await file.text());
      appendImportedHtml(html, 'Markdown 文件');
    } finally {
      if (importMdInputRef.current) importMdInputRef.current.value = '';
    }
  };

  const insertPlainText = () => {
    const text = importText.trim();
    if (!text) {
      setImportHint('请先粘贴需要导入的纯文本。');
      return;
    }
    const escape = (value: string) => value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    const html = text
      .replace(/\r\n/g, '\n')
      .split(/\n{2,}/)
      .map((block) => `<p>${block.split('\n').map((line) => escape(line.trim())).filter(Boolean).join('<br>')}</p>`)
      .join('');
    appendImportedHtml(html, '纯文本');
    setImportText('');
  };

  useEffect(() => () => {
    editorRef.current = null;
  }, []);

  useEffect(() => {
    if (!isChannelPickerOpen) return undefined;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !channelPickerRef.current?.contains(event.target)) {
        setIsChannelPickerOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsChannelPickerOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isChannelPickerOpen]);

  useEffect(() => {
    let isMounted = true;
    const params = new URLSearchParams(window.location.search);
    const nextArticleId = params.get('id') || '';
    const initialChannelSlug = params.get('channel') || '';
    setArticleId(nextArticleId);
    setChannelSlug(initialChannelSlug);

    const loadInitialData = async () => {
      setIsLoading(true);
      setMessage(null);
      updateAttachments([]);
      try {
        const channelResult = await AdminApi.channels({ scope });
        const channelRows = (channelResult.data || []) as Channel[];
        if (!isMounted) return;
        setChannels(channelRows);
        try {
          const navigationResult = await AdminApi.navigation();
          if (!isMounted) return;
          setNavigationChannels(((navigationResult.data || []) as Channel[]));
        } catch {
          setNavigationChannels(channelRows);
        }

        if (nextArticleId) {
          const articleResult = await AdminApi.article(nextArticleId, { scope });
          const article = (articleResult.data || null) as ArticleEditorRow | null;
          if (!isMounted || !article) return;
          const articleChannels = article.main_channels?.length ? article.main_channels : article.main_channel ? [article.main_channel] : [];
          const channelIds = articleChannels.map((channel) => typeof channel === 'object' ? channel.id : channel).filter(Boolean);
          const inactiveChannels = articleChannels
            .filter((channel): channel is Channel => typeof channel === 'object' && Boolean(channel?.id))
            .filter((channel) => !channelRows.some((item) => String(item.id) === String(channel.id)))
            .map((channel) => ({ ...channel, name: `${channel.name || '已停用分类'}（已停用）` }));
          if (inactiveChannels.length) setChannels([...channelRows, ...inactiveChannels]);

          const coverId = getCoverId(article.cover);
          setForm({
            ...emptyArticle(),
            ...article,
            main_channel: channelIds[0] || '',
            main_channels: channelIds,
            status: article.status || 'draft',
            publish_at: toLocalDateTime(article.publish_at),
            cover: coverId,
            content: article.content || '',
            attachments: article.attachments || [],
          });
          contentRef.current = article.content || '';
          setCoverPreview(coverId ? `/admin-api/assets/${encodeURIComponent(coverId)}` : '');
          updateAttachments(normalizeAttachmentEntries(article.attachments));
          if (editorRef.current) editorRef.current.setHtml(article.content || '<p></p>');
          AdminApi.articleMeta(nextArticleId)
            .then((result) => {
              if (isMounted && result.data) setReviewMeta({ ...emptyReviewMeta(), ...result.data });
            })
            .catch(() => undefined);
        } else if (initialChannelSlug) {
          // 从社会责任等固定栏目列表进入新增时，自动预选对应栏目。
          const initialChannel = channelRows.find((item) => String(item.slug || '') === initialChannelSlug);
          if (initialChannel?.id) setChannelIds([String(initialChannel.id)]);
        }
      } catch (err) {
        if (!isMounted) return;
        setMessage({ text: err instanceof Error ? err.message : '页面初始化失败。', type: 'error' });
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadInitialData();
    return () => {
      isMounted = false;
    };
  }, [scope]);

  const setCover = (fileId: string, previewUrl = '') => {
    setForm((prev) => ({ ...prev, cover: fileId }));
    setCoverPreview(fileId ? previewUrl || `/admin-api/assets/${encodeURIComponent(fileId)}` : '');
  };

  const updateAttachments = (next: AttachmentItem[]) => {
    setAttachments(next);
    setForm((prev) => ({
      ...prev,
      attachments: next.map((item) => ({ title: item.title, file: item.file })),
    }));
  };

  const setEditorHtml = (html: string) => {
    contentRef.current = html;
    setForm((prev) => ({ ...prev, content: html }));
    if (editorRef.current) editorRef.current.setHtml(html);
  };

  const buildAttachmentLinkHtml = (item: AttachmentItem) => {
    const href = item.url || '';
    if (!href) return '';
    const title = (item.title || item.filename || '附件').replace(/"/g, '&quot;');
    const filename = (item.filename || item.title || 'attachment').replace(/"/g, '&quot;');
    return `<p><a href="${href}" target="_blank" rel="noopener noreferrer" download="${filename}">附件下载：${title}</a></p>`;
  };

  const insertAttachmentLinksIntoContent = (items: AttachmentItem[]) => {
    if (!items.length) return;
    const currentHtml = getEditorContent();
    const attachmentHtml = items.map(buildAttachmentLinkHtml).filter(Boolean).join('');
    if (!attachmentHtml) return;
    const nextHtml = `${currentHtml || '<p><br></p>'}${attachmentHtml}`;
    setEditorHtml(nextHtml);
  };

  const removeAttachmentLinksFromContent = (item: AttachmentItem) => {
    const currentHtml = getEditorContent();
    if (!currentHtml || typeof window === 'undefined') return;
    const parser = new window.DOMParser();
    const doc = parser.parseFromString(currentHtml, 'text/html');
    const anchors = Array.from(doc.querySelectorAll('a')).filter((anchor) => anchor.getAttribute('href') === item.url);
    if (!anchors.length) return;
    anchors.forEach((anchor) => {
      const parent = anchor.parentElement;
      const parentText = parent?.textContent?.trim() || '';
      if (parent?.tagName === 'P' && parentText === anchor.textContent?.trim()) {
        parent.remove();
      } else {
        anchor.remove();
      }
    });
    setEditorHtml(doc.body.innerHTML || '<p><br></p>');
  };

  const reorderAttachments = (sourceId: string, targetId: string) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    const sourceIndex = attachments.findIndex((item) => item.id === sourceId);
    const targetIndex = attachments.findIndex((item) => item.id === targetId);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const next = [...attachments];
    const [moved] = next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, moved);
    updateAttachments(next);
  };

  const removeAttachment = (id: string) => {
    const current = attachments.find((item) => item.id === id);
    if (!current) return;
    removeAttachmentLinksFromContent(current);
    updateAttachments(attachments.filter((item) => item.id !== id));
  };

  const uploadCover = async () => {
    const file = coverInputRef.current?.files?.[0];
    const error = validateImageFile(file, '封面图');
    if (error) {
      setMessage({ text: error, type: 'error' });
      return;
    }
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file as File);
      const result = await AdminApi.uploadFile(formData);
      const uploaded = (result.data || {}) as UploadPayload;
      if (!uploaded.id) throw new Error('上传成功但未返回文件 ID。');
      setCover(uploaded.id, uploaded.preview_url);
      setMessage({ text: '封面图上传成功。', type: 'success' });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : '封面图上传失败，请稍后重试。', type: 'error' });
    } finally {
      setIsUploading(false);
    }
  };

  const uploadAttachments = async (
    files: File[],
    options: { insertIntoContent?: boolean; resetInput?: () => void } = {},
  ): Promise<AttachmentItem[]> => {
    if (!files.length) {
      setMessage({ text: '请选择附件文件。', type: 'error' });
      return [];
    }
    const validationError = files.map((file) => validateAttachmentFile(file)).find(Boolean);
    if (validationError) {
      setMessage({ text: validationError, type: 'error' });
      return [];
    }
    setIsUploadingAttachment(true);
    try {
      const uploadedItems: AttachmentItem[] = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        const result = await AdminApi.uploadFile(formData);
        const uploaded = (result.data || {}) as UploadPayload;
        if (!uploaded.id) throw new Error('上传成功但未返回附件文件 ID。');
        uploadedItems.push({
          id: `${uploaded.id}-${Date.now()}-${uploadedItems.length}`,
          title: uploaded.filename || file.name,
          file: uploaded.id,
          filename: uploaded.filename || file.name,
          url: uploaded.preview_url || uploaded.asset_url || `/admin-api/assets/${encodeURIComponent(uploaded.id)}`,
        });
      }
      const nextList = [...attachments, ...uploadedItems];
      updateAttachments(nextList);
      if (options.insertIntoContent) insertAttachmentLinksIntoContent(uploadedItems);
      setMessage({ text: files.length > 1 ? `已上传 ${files.length} 个附件。` : '附件上传成功。', type: 'success' });
      options.resetInput?.();
      return uploadedItems;
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : '附件上传失败，请稍后重试。', type: 'error' });
      return [];
    } finally {
      setIsUploadingAttachment(false);
    }
  };

  const buildPayload = (statusOverride: ArticleStatus) => ({
    title: String(form.title || '').trim(),
    subtitle: String(form.subtitle || '').trim(),
    summary: String(form.summary || '').trim(),
    main_channel: Array.isArray(form.main_channels) ? form.main_channels.map((channel) => typeof channel === 'object' ? channel.id : channel).filter(Boolean) : [],
    status: normalizeStatus(statusOverride),
    source: String(form.source || '').trim(),
    author: String(form.author || '').trim(),
    publish_at: fromLocalDateTime(String(form.publish_at || '')),
    content: sanitizeRichTextHtml(getEditorContent()).html,
    cover: getCoverId(form.cover),
    is_top: Boolean(form.is_top),
    is_home_recommend: Boolean(form.is_home_recommend),
    sort: Number(form.sort) || 0,
    attachments: attachments.map((item) => ({ title: item.title.trim() || item.filename || '附件', file: item.file })),
  });

  const validatePayload = (payload: ReturnType<typeof buildPayload>) => {
    if (!payload.title) return '请输入标题。';
    if (!payload.main_channel.length) return '请至少选择一个栏目。';
    if (!payload.content.trim()) return '请输入正文。';
    if (/<img[^>]+src=["']data:image\//i.test(payload.content)) {
      return '正文包含未上传的粘贴图片（base64）。请使用“图片上传”或“上传附件并插入正文”功能重新插入图片后再保存。';
    }
    return '';
  };

  const saveArticle = async (nextStatus: ArticleStatus) => {
    const payload = buildPayload(nextStatus);
    const error = validatePayload(payload);
    if (error) {
      setMessage({ text: error, type: 'error' });
      return;
    }

    setIsBusy(true);
    try {
      const result = articleId
        ? await AdminApi.updateArticle(articleId, payload, { scope })
        : await AdminApi.createArticle(payload, { scope });
      const saved = (result.data || {}) as { id?: string };
      const savedId = saved.id || articleId;
      if (savedId) {
        // 审核/发布人员只存后台本地文件，保存失败不影响正文。
        await AdminApi.saveArticleMeta(savedId, reviewMeta).catch(() => undefined);
      }
      if (!articleId && savedId) {
        setArticleId(savedId);
        window.history.replaceState(null, '', `${isNotice ? '/admin/notice-edit' : '/admin/article-edit'}?id=${encodeURIComponent(savedId)}`);
      }
      const text = nextStatus === 'published' ? copy.publishText : nextStatus === 'archived' ? copy.archiveText : copy.saveText;
      setMessage({ text, type: 'success' });
      window.setTimeout(() => {
        window.location.href = copy.listHref;
      }, 500);
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : '保存失败，请稍后重试。', type: 'error' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleSubmit = (event: { preventDefault: () => void }) => {
    event.preventDefault();
  };

  return (
    <main className="dashboard-content">
      <form className="editor-card" onSubmit={handleSubmit}>
        <div className="form-actions top-actions">
          <a className="secondary-button" href={copy.listHref}>返回列表</a>
          <a className="secondary-button" href={copy.categoryHref}>分类管理</a>
          <button className="secondary-button" type="button" disabled={isBusy || isLoading} onClick={() => saveArticle(normalizeStatus(String(form.status || 'draft')))}>保存</button>
          <button className="secondary-button" type="button" disabled={isBusy || isLoading} onClick={() => saveArticle('draft')}>保存草稿</button>
          <button className="secondary-button" type="button" disabled={isBusy || isLoading} onClick={() => saveArticle('archived')}>归档</button>
          <button className="primary-link-button" type="button" disabled={isBusy || isLoading} onClick={() => saveArticle('published')}>发布</button>
        </div>

        {message ? <div className={`inline-message ${message.type || ''}`.trim()}>{message.text}</div> : null}

        <div className="section-title-row">
          <div>
            <p className="eyebrow">{copy.eyebrow}</p>
            <h2>{articleId ? copy.editTitle : copy.createTitle}</h2>
          </div>
          <span className={`status-badge status-${form.status || 'draft'}`}>
            {form.status === 'published' ? '已发布' : form.status === 'archived' ? '已归档' : '草稿'}
          </span>
        </div>

        <div className="editor-grid">
          <label className="span-2">标题 <span className="required">*</span>
            <input type="text" maxLength={255} required value={form.title || ''} onChange={(event) => setField('title', event.target.value)} />
          </label>
          <label className="span-2">副标题
            <input type="text" maxLength={255} value={form.subtitle || ''} onChange={(event) => setField('subtitle', event.target.value)} />
          </label>
          <label className="span-2">摘要
            <textarea rows={3} maxLength={500} value={form.summary || ''} onChange={(event) => setField('summary', event.target.value)} />
          </label>
          <div className="channel-multi-field">
            <span>栏目 <span className="required">*</span></span>
            <div className="channel-dropdown" ref={channelPickerRef}>
              <button
                className={`channel-dropdown-trigger${selectedChannels.length ? '' : ' is-empty'}`}
                type="button"
                aria-haspopup="true"
                aria-expanded={isChannelPickerOpen}
                disabled={isLoading}
                onClick={() => setIsChannelPickerOpen((open) => !open)}
              >
                <span className="channel-dropdown-summary">
                  {selectedChannels.length
                    ? `已选择 ${selectedChannels.length} 个栏目：${selectedChannels.map((channel) => channel.name || channel.slug || channel.id).join('、')}`
                    : isLoading ? '正在加载栏目...' : '请选择栏目'}
                </span>
                <span className="channel-dropdown-arrow" aria-hidden="true">▾</span>
              </button>
              {isChannelPickerOpen ? (
                <div className="channel-tree-picker" role="group" aria-label="栏目树形多选列表" aria-busy={isLoading}>
                  {channelTree.length ? (
                    <ul className="channel-tree-list">
                      {channelTree.map((node) => renderChannelTreeNode(node, selectedChannelIds, expandedChannelIds, isLoading, toggleChannelBranch, toggleChannelExpanded))}
                    </ul>
                  ) : <span className="field-help">暂无可选栏目。</span>}
                </div>
              ) : null}
            </div>
            <span className="field-help">按导航层级展开显示；勾选父级会同时选择全部可选子级，取消父级则一并取消，部分子级已选时点击父级会补全选择。</span>
          </div>
          <label>当前状态
            <select value={String(form.status || 'draft')} onChange={(event) => setField('status', event.target.value)}>
              <option value="draft">草稿</option>
              <option value="published">已发布</option>
              <option value="archived">已归档</option>
            </select>
          </label>
          <label>来源
            <input type="text" maxLength={128} value={form.source || ''} onChange={(event) => setField('source', event.target.value)} />
          </label>
          <label>作者
            <input type="text" maxLength={128} value={form.author || ''} onChange={(event) => setField('author', event.target.value)} />
          </label>
          <label>一审一校
            <input type="text" maxLength={64} value={reviewMeta.firstReviewer} onChange={(event) => setReviewField('firstReviewer', event.target.value)} />
          </label>
          <label>二审二校
            <input type="text" maxLength={64} value={reviewMeta.secondReviewer} onChange={(event) => setReviewField('secondReviewer', event.target.value)} />
          </label>
          <label>三审三校
            <input type="text" maxLength={64} value={reviewMeta.thirdReviewer} onChange={(event) => setReviewField('thirdReviewer', event.target.value)} />
          </label>
          <label>发布人员
            <input type="text" maxLength={64} value={reviewMeta.publisher} onChange={(event) => setReviewField('publisher', event.target.value)} />
          </label>
          <span className="field-help span-2">审核与发布人员仅在后台保存并用于数据导出，不在前台展示。</span>
          <label>发布时间
            <input type="datetime-local" value={form.publish_at || ''} onChange={(event) => setField('publish_at', event.target.value)} />
          </label>
          <label className="article-top-field">首页置顶
            <span className="article-top-switch">
              <input type="checkbox" checked={Boolean(form.is_top)} onChange={(event) => setField('is_top', event.target.checked)} />
              <span>{form.is_top ? '已置顶，首页优先展示' : '未置顶'}</span>
            </span>
          </label>
          <label>首页排序（数字越小越靠前，0 表示按发布时间）
            <input type="number" step="1" min={0} value={String(form.sort ?? 0)} onChange={(event) => setField('sort', Number(event.target.value || 0))} />
          </label>

          <div className="cover-field span-2">
            <label htmlFor="cover-file">封面图（JPG / PNG / WEBP，50MB以内）</label>
            <div className="cover-upload-row">
              <input id="cover-file" ref={coverInputRef} type="file" accept="image/jpeg,image/png,image/webp" />
              <button className="secondary-button" type="button" disabled={isUploading} onClick={uploadCover}>{isUploading ? '正在上传...' : '上传封面'}</button>
            </div>
            <p className="field-help">{copy.coverHelp}</p>
            {coverPreview ? (
              <div className="cover-preview-wrap">
                <img className="cover-preview" src={coverPreview} alt={copy.coverAlt} />
                <button className="text-button" type="button" onClick={() => {
                  if (coverInputRef.current) coverInputRef.current.value = '';
                  setCover('');
                }}>移除封面</button>
              </div>
            ) : null}
          </div>

          <div className="cover-field span-2">
            <label htmlFor="attachment-file">附件上传（PDF / Word / Excel，50MB以内）</label>
            <div className="cover-upload-row">
              <input
                id="attachment-file"
                ref={attachmentInputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.xls,.xlsx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              />
              <button
                className="secondary-button"
                type="button"
                disabled={isUploadingAttachment}
                onClick={() => uploadAttachments(Array.from(attachmentInputRef.current?.files || []), {
                  resetInput: () => {
                    if (attachmentInputRef.current) attachmentInputRef.current.value = '';
                  },
                })}
              >
                {isUploadingAttachment ? '正在上传...' : '上传附件'}
              </button>
            </div>
            <p className="field-help">{copy.attachmentHelp} 支持一次选择多个文件，附件列表支持拖动排序。</p>
            {attachments.length ? (
              <div className="attachment-list">
                {attachments.map((item, index) => (
                  <div
                    className={`attachment-item ${dragOverAttachmentId === item.id ? 'is-drag-over' : ''}`.trim()}
                    key={item.id}
                    draggable
                    onDragStart={() => {
                      setDraggingAttachmentId(item.id);
                      setDragOverAttachmentId(item.id);
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      if (dragOverAttachmentId !== item.id) setDragOverAttachmentId(item.id);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      reorderAttachments(draggingAttachmentId, item.id);
                      setDraggingAttachmentId('');
                      setDragOverAttachmentId('');
                    }}
                    onDragEnd={() => {
                      setDraggingAttachmentId('');
                      setDragOverAttachmentId('');
                    }}
                  >
                    <div className="attachment-drag-handle" aria-hidden="true" title="拖动排序">::</div>
                    <div className="attachment-meta">
                      <input
                        type="text"
                        value={item.title}
                        maxLength={120}
                        onChange={(event) => {
                          const next = attachments.map((entry, entryIndex) => entryIndex === index ? { ...entry, title: event.target.value } : entry);
                          updateAttachments(next);
                        }}
                        placeholder="附件标题"
                      />
                      <span className="attachment-name">{item.filename || item.title}</span>
                    </div>
                    <div className="table-actions">
                      <a className="text-link" href={item.url || `/admin-api/assets/${encodeURIComponent(item.file)}`} target="_blank" rel="noreferrer">预览</a>
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => removeAttachment(item.id)}
                      >
                        移除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="span-2">
            <label>正文 <span className="required">*</span></label>
            <div className="content-editor-tools">
              <input
                ref={contentAttachmentInputRef}
                className="content-editor-file"
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.xls,.xlsx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              />
              <button
                className="secondary-button"
                type="button"
                disabled={isUploadingAttachment}
                onClick={() => uploadAttachments(Array.from(contentAttachmentInputRef.current?.files || []), {
                  insertIntoContent: true,
                  resetInput: () => {
                    if (contentAttachmentInputRef.current) contentAttachmentInputRef.current.value = '';
                  },
                })}
              >
                {isUploadingAttachment ? '正在上传附件...' : '上传附件并插入正文'}
              </button>
            </div>
            <p className="field-help">在正文区域可一次上传多个 PDF、Word、Excel，系统会按当前顺序批量插入可下载链接；上方附件列表支持删除和拖动排序。</p>
            <div className="import-tools">
              <button className="secondary-button" type="button" onClick={() => setIsImportOpen((current) => !current)}>
                {isImportOpen ? '收起导入' : '导入'}
              </button>
              <span className="field-help">支持链接抓取、Word（图片自动上传）、HTML、Markdown 和纯文本。</span>
            </div>
            {isImportOpen ? (
              <div className="import-panel">
                <div className="import-row">
                  <input
                    type="url"
                    value={importUrl}
                    onChange={(event) => setImportUrl(event.target.value)}
                    placeholder="粘贴文章链接，例如 https://www.sc.gov.cn/..."
                    disabled={isImporting}
                  />
                  <button className="secondary-button" type="button" disabled={isImporting} onClick={importFromUrl}>
                    {isImporting ? '处理中...' : '抓取导入'}
                  </button>
                </div>
                <div className="import-actions">
                  <button className="secondary-button" type="button" disabled={isImporting} onClick={() => importWordInputRef.current?.click()}>导入 Word</button>
                  <button className="secondary-button" type="button" disabled={isImporting} onClick={() => importHtmlInputRef.current?.click()}>导入 HTML</button>
                  <button className="secondary-button" type="button" disabled={isImporting} onClick={() => importMdInputRef.current?.click()}>导入 MD</button>
                </div>
                <input ref={importWordInputRef} type="file" accept=".docx" style={{ display: 'none' }} onChange={(event) => importWordFile(event.target.files?.[0])} />
                <input ref={importHtmlInputRef} type="file" accept=".html,.htm" style={{ display: 'none' }} onChange={(event) => importHtmlFile(event.target.files?.[0])} />
                <input ref={importMdInputRef} type="file" accept=".md,.markdown" style={{ display: 'none' }} onChange={(event) => importMarkdownFile(event.target.files?.[0])} />
                <textarea
                  className="import-textarea"
                  rows={4}
                  value={importText}
                  onChange={(event) => setImportText(event.target.value)}
                  placeholder="粘贴纯文本，按空行分段，点击“插入纯文本”追加到正文。"
                />
                <div className="import-actions">
                  <button className="secondary-button" type="button" disabled={isImporting} onClick={insertPlainText}>插入纯文本</button>
                </div>
                {importHint ? <p className="field-help">{importHint}</p> : null}
              </div>
            ) : null}
            {!editorFallback ? (
              <CmsRichTextEditor
                value={form.content || ''}
                minHeight={520}
                uploadImage={async (file) => {
                  setMessage({ text: '正文图片上传中...', type: 'info' });
                  const uploaded = await uploadInlineImageToUrl(file);
                  setMessage({ text: '正文图片上传成功。', type: 'success' });
                  return { url: uploaded.url, filename: uploaded.filename };
                }}
                onReady={(handle) => {
                  editorRef.current = handle;
                  const current = contentRef.current || form.content || '';
                  if (current && !handle.getHtml()) handle.setHtml(current);
                }}
                onChange={(html) => {
                  contentRef.current = html;
                  setField('content', html);
                }}
                onError={(errorText) => {
                  setEditorFallback(true);
                  setMessage({ text: errorText, type: 'error' });
                }}
              />
            ) : null}
            <textarea
              className="content-editor"
              rows={16}
              required
              hidden={!editorFallback}
              value={form.content || ''}
              onChange={(event) => {
                contentRef.current = event.target.value;
                setField('content', event.target.value);
              }}
            />
          </div>
        </div>

        <div className="form-actions">
          <a className="secondary-button" href={copy.listHref}>返回列表</a>
          <button className="secondary-button" type="button" disabled={isBusy || isLoading} onClick={() => saveArticle(normalizeStatus(String(form.status || 'draft')))}>保存</button>
          <button className="secondary-button" type="button" disabled={isBusy || isLoading} onClick={() => saveArticle('draft')}>保存草稿</button>
          <button className="secondary-button" type="button" disabled={isBusy || isLoading} onClick={() => saveArticle('archived')}>归档</button>
          <button className="primary-link-button" type="button" disabled={isBusy || isLoading} onClick={() => saveArticle('published')}>发布</button>
        </div>
      </form>
    </main>
  );
}
