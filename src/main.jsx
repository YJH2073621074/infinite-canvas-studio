import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowLeftRight,
  Bot,
  Boxes,
  Check,
  ChevronDown,
  Clock3,
  Download,
  FileJson,
  FolderOpen,
  Image as ImageIcon,
  KeyRound,
  LayoutGrid,
  Link2,
  LoaderCircle,
  Map,
  Maximize,
  MessageSquareText,
  Minus,
  Moon,
  MousePointer2,
  Plus,
  Redo2,
  Save,
  Settings2,
  Sparkles,
  StickyNote,
  Sun,
  Trash2,
  Undo2,
  Upload,
  WandSparkles,
  X,
  Zap
} from 'lucide-react';
import './styles.css';

const STORAGE_KEY = 'starflow-canvas-v1';
const API_KEY = 'starflow-relay-key';

const NODE_META = {
  note: { label: '灵感便签', icon: StickyNote, description: '记录提示词、脚本或创作想法' },
  chat: { label: '文本生成', icon: MessageSquareText, description: '调用 LLM 润色或扩写内容' },
  image: { label: '图片生成', icon: ImageIcon, description: '通过中转 API 生成图片' },
  result: { label: '结果预览', icon: Sparkles, description: '承接上游生成结果' }
};

const defaultSettings = {
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-image-1',
  chatModel: 'gpt-4.1-mini',
  modelsPath: '/models',
  imagePath: '/images/generations',
  chatPath: '/chat/completions',
  authHeader: 'Authorization',
  authScheme: 'Bearer'
};

const seedNodes = [
  {
    id: 'note-1',
    type: 'note',
    x: 520,
    y: 280,
    title: '灵感便签',
    value: '一座漂浮在云海中的未来图书馆，清晨柔光，电影感构图',
    status: 'ready'
  },
  {
    id: 'image-1',
    type: 'image',
    x: 880,
    y: 238,
    title: '图片生成',
    value: '一座漂浮在云海中的未来图书馆，建筑边缘泛着冷白色微光，清晨薄雾，宽银幕电影构图',
    ratio: '1024x1024',
    status: 'idle'
  },
  {
    id: 'result-1',
    type: 'result',
    x: 1260,
    y: 260,
    title: '结果预览',
    value: '',
    image: '',
    status: 'idle'
  }
];

const seedEdges = [
  { id: 'edge-1', from: 'note-1', to: 'image-1' },
  { id: 'edge-2', from: 'image-1', to: 'result-1' }
];

function loadWorkspace() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.nodes?.length) {
      return {
        nodes: saved.nodes,
        edges: saved.edges || [],
        camera: saved.camera || { x: -230, y: -110, zoom: 0.86 },
        settings: { ...defaultSettings, ...(saved.settings || {}), apiKey: sessionStorage.getItem(API_KEY) || '' }
      };
    }
  } catch {
    // Fall through to a safe fresh canvas.
  }
  return {
    nodes: seedNodes,
    edges: seedEdges,
    camera: { x: -230, y: -110, zoom: 0.86 },
    settings: { ...defaultSettings, apiKey: sessionStorage.getItem(API_KEY) || '' }
  };
}

function uniqueId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function normalizeApiKey(value) {
  return String(value || '')
    .trim()
    .replace(/^Bearer\s+/i, '')
    .trim();
}

function nodeSize(type) {
  if (type === 'image') return { width: 320, height: 365 };
  if (type === 'result') return { width: 300, height: 300 };
  if (type === 'chat') return { width: 320, height: 300 };
  return { width: 290, height: 220 };
}

async function relayRequest(settings, path, payload, method = 'POST') {
  const apiKey = normalizeApiKey(settings.apiKey);
  const response = await fetch('/api/relay', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      baseUrl: settings.baseUrl,
      apiKey,
      path,
      payload,
      method,
      authHeader: settings.authHeader,
      authScheme: settings.authScheme
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.error || `请求失败（${response.status}）`;
    if (response.status === 401 && /invalid token|unauthorized|authentication/i.test(message)) {
      throw new Error('Token 无效或未发送。请重新复制 Token 本体（通常以 sk- 开头），不要包含“Bearer ”，并确认 Token 未过期或被禁用。');
    }
    throw new Error(message);
  }
  return data;
}

function IconButton({ label, active, children, className = '', ...props }) {
  return (
    <button className={`icon-button ${active ? 'is-active' : ''} ${className}`} aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}

function App() {
  const initial = useMemo(loadWorkspace, []);
  const [nodes, setNodes] = useState(initial.nodes);
  const [edges, setEdges] = useState(initial.edges);
  const [camera, setCamera] = useState(initial.camera);
  const [settings, setSettings] = useState(initial.settings);
  const [selectedId, setSelectedId] = useState('image-1');
  const [connectingFrom, setConnectingFrom] = useState('');
  const [connectionPreview, setConnectionPreview] = useState(null);
  const [addMenu, setAddMenu] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [nodeMeasurements, setNodeMeasurements] = useState({});
  // Google 风格默认浅色；首次打开跟随系统深色偏好，之后用右上角开关切换。
  const [light, setLight] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return !window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return true;
  });
  const [toast, setToast] = useState('');
  const [savedAt, setSavedAt] = useState('已保存到本地');
  const [history, setHistory] = useState([]);
  const [future, setFuture] = useState([]);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const panRef = useRef(null);
  const connectionDragRef = useRef(null);
  const importRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const safeSettings = { ...settings, apiKey: '' };
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ nodes, edges, camera, settings: safeSettings }));
      sessionStorage.setItem(API_KEY, settings.apiKey || '');
      setSavedAt('刚刚保存');
    }, 380);
    return () => window.clearTimeout(timer);
  }, [nodes, edges, camera, settings]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!imagePreview) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setImagePreview(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [imagePreview]);

  const commit = (updater) => {
    setHistory((items) => [...items.slice(-29), { nodes, edges }]);
    setFuture([]);
    updater();
  };

  const undo = () => {
    const previous = history.at(-1);
    if (!previous) return;
    setFuture((items) => [{ nodes, edges }, ...items]);
    setNodes(previous.nodes);
    setEdges(previous.edges);
    setHistory((items) => items.slice(0, -1));
  };

  const redo = () => {
    const next = future[0];
    if (!next) return;
    setHistory((items) => [...items, { nodes, edges }]);
    setNodes(next.nodes);
    setEdges(next.edges);
    setFuture((items) => items.slice(1));
  };

  const screenToWorld = (clientX, clientY) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: (clientX - rect.left - camera.x) / camera.zoom,
      y: (clientY - rect.top - camera.y) / camera.zoom
    };
  };

  const addNode = (type, worldPosition) => {
    const position = worldPosition || screenToWorld(window.innerWidth / 2, window.innerHeight / 2);
    const node = {
      id: uniqueId(type),
      type,
      x: position.x - 140,
      y: position.y - 100,
      title: NODE_META[type].label,
      value: type === 'note' ? '写下你的灵感…' : '',
      ratio: '1024x1024',
      image: '',
      status: 'idle'
    };
    commit(() => setNodes((items) => [...items, node]));
    setSelectedId(node.id);
    setAddMenu(null);
  };

  const deleteNode = (id) => {
    commit(() => {
      setNodes((items) => items.filter((node) => node.id !== id));
      setEdges((items) => items.filter((edge) => edge.from !== id && edge.to !== id));
    });
    setSelectedId('');
  };

  const updateNode = (id, patch) => {
    setNodes((items) => items.map((node) => (node.id === id ? { ...node, ...patch } : node)));
  };

  const measureNode = useCallback((id, size) => {
    setNodeMeasurements((measurements) => {
      const previous = measurements[id];
      if (previous?.width === size.width && previous?.height === size.height) return measurements;
      return { ...measurements, [id]: size };
    });
  }, []);

  const onNodePointerDown = (event, node) => {
    if (event.button !== 0 || event.target.closest('input, textarea, select, button, .port')) return;
    event.stopPropagation();
    setSelectedId(node.id);
    dragRef.current = {
      id: node.id,
      startX: event.clientX,
      startY: event.clientY,
      nodeX: node.x,
      nodeY: node.y,
      moved: false
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onNodePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = (event.clientX - drag.startX) / camera.zoom;
    const dy = (event.clientY - drag.startY) / camera.zoom;
    drag.moved = drag.moved || Math.abs(dx) + Math.abs(dy) > 2;
    updateNode(drag.id, { x: drag.nodeX + dx, y: drag.nodeY + dy });
  };

  const onNodePointerUp = () => {
    const finishedDrag = dragRef.current;
    dragRef.current = null;
    if (finishedDrag?.moved) {
      setHistory((items) => [...items.slice(-29), {
        nodes: nodes.map((node) => node.id === finishedDrag.id
          ? { ...node, x: finishedDrag.nodeX, y: finishedDrag.nodeY }
          : node),
        edges
      }]);
      setFuture([]);
    }
  };

  const onCanvasPointerDown = (event) => {
    if (event.button !== 0 || event.target.closest('.canvas-node, button, input, textarea, select')) return;
    setSelectedId('');
    setAddMenu(null);
    panRef.current = { startX: event.clientX, startY: event.clientY, x: camera.x, y: camera.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onCanvasPointerMove = (event) => {
    const activePan = panRef.current;
    if (!activePan) return;
    setCamera((view) => ({
      ...view,
      x: activePan.x + event.clientX - activePan.startX,
      y: activePan.y + event.clientY - activePan.startY
    }));
  };

  const onCanvasPointerUp = () => {
    panRef.current = null;
  };

  const onWheel = (event) => {
    event.preventDefault();
    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;
    if (event.ctrlKey || event.metaKey || Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      const nextZoom = clamp(camera.zoom * Math.exp(-event.deltaY * 0.0012), 0.25, 2);
      const worldX = (mouseX - camera.x) / camera.zoom;
      const worldY = (mouseY - camera.y) / camera.zoom;
      setCamera({
        x: mouseX - worldX * nextZoom,
        y: mouseY - worldY * nextZoom,
        zoom: nextZoom
      });
    } else {
      setCamera((view) => ({ ...view, x: view.x - event.deltaX, y: view.y - event.deltaY }));
    }
  };

  const onDoubleClick = (event) => {
    if (event.target !== event.currentTarget && event.target.closest('.canvas-node')) return;
    setAddMenu({ x: event.clientX, y: event.clientY, world: screenToWorld(event.clientX, event.clientY) });
  };

  const connectNodes = (fromId, toId) => {
    if (!fromId || !toId || fromId === toId) return;
    if (edges.some((edge) => edge.from === fromId && edge.to === toId)) {
      setConnectingFrom('');
      setToast('这两个节点已经连接');
      return;
    }
    commit(() => setEdges((items) => items.some((edge) => edge.from === fromId && edge.to === toId)
      ? items
      : [...items, { id: uniqueId('edge'), from: fromId, to: toId }]));
    setConnectingFrom('');
    setToast('节点已连接');
  };

  const handlePort = (nodeId, kind) => {
    if (kind === 'out') {
      setConnectingFrom((current) => current === nodeId ? '' : nodeId);
      setToast('请选择另一个节点的输入端口');
      return;
    }
    if (!connectingFrom || connectingFrom === nodeId) return;
    connectNodes(connectingFrom, nodeId);
  };

  const startConnectionDrag = (event, nodeId) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const pointer = screenToWorld(event.clientX, event.clientY);
    connectionDragRef.current = {
      from: nodeId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false
    };
    setConnectingFrom(nodeId);
    setConnectionPreview({ from: nodeId, x: pointer.x, y: pointer.y });

    const handleWindowMove = (moveEvent) => moveConnectionDrag(moveEvent);
    const handleWindowEnd = (endEvent) => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', handleWindowEnd);
      window.removeEventListener('pointercancel', handleWindowEnd);
      endConnectionDrag(endEvent);
    };
    connectionDragRef.current.handleWindowMove = handleWindowMove;
    connectionDragRef.current.handleWindowEnd = handleWindowEnd;
    window.addEventListener('pointermove', handleWindowMove, { passive: false });
    window.addEventListener('pointerup', handleWindowEnd);
    window.addEventListener('pointercancel', handleWindowEnd);
  };

  const moveConnectionDrag = (event) => {
    const activeConnection = connectionDragRef.current;
    if (!activeConnection) return;
    activeConnection.moved = activeConnection.moved
      || Math.abs(event.clientX - activeConnection.startX) + Math.abs(event.clientY - activeConnection.startY) > 4;
    const pointer = screenToWorld(event.clientX, event.clientY);
    setConnectionPreview({ from: activeConnection.from, x: pointer.x, y: pointer.y });
  };

  const endConnectionDrag = (event) => {
    const finishedConnection = connectionDragRef.current;
    if (!finishedConnection) return;
    connectionDragRef.current = null;
    setConnectionPreview(null);

    const targetPort = document.elementFromPoint(event.clientX, event.clientY)?.closest('.port-in');
    const targetNodeId = targetPort?.dataset.nodeId || '';
    if (targetNodeId && targetNodeId !== finishedConnection.from) {
      connectNodes(finishedConnection.from, targetNodeId);
      return;
    }

    if (finishedConnection.moved) {
      setConnectingFrom('');
      setToast('请把连线拖到目标节点左侧端口');
    } else {
      setToast('点击目标节点左侧端口完成连线');
    }
  };

  const edgePaths = edges.map((edge) => {
    const from = nodes.find((node) => node.id === edge.from);
    const to = nodes.find((node) => node.id === edge.to);
    if (!from || !to) return null;
    const fromSize = nodeMeasurements[from.id] || nodeSize(from.type);
    const toSize = nodeMeasurements[to.id] || nodeSize(to.type);
    const x1 = from.x + fromSize.width;
    const y1 = from.y + fromSize.height / 2;
    const x2 = to.x;
    const y2 = to.y + toSize.height / 2;
    const bend = Math.max(90, Math.abs(x2 - x1) * 0.45);
    return { ...edge, d: `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}` };
  }).filter(Boolean);

  const previewPath = (() => {
    if (!connectionPreview) return '';
    const from = nodes.find((node) => node.id === connectionPreview.from);
    if (!from) return '';
    const fromSize = nodeMeasurements[from.id] || nodeSize(from.type);
    const x1 = from.x + fromSize.width;
    const y1 = from.y + fromSize.height / 2;
    const x2 = connectionPreview.x;
    const y2 = connectionPreview.y;
    const bend = Math.max(70, Math.abs(x2 - x1) * 0.42);
    return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
  })();

  const generateImage = async (node) => {
    if (!settings.baseUrl || !settings.model) {
      setSettingsOpen(true);
      setToast('请先配置中转 API');
      return;
    }
    updateNode(node.id, { status: 'loading', error: '' });
    try {
      const data = await relayRequest(settings, settings.imagePath, {
        model: settings.model,
        prompt: node.value,
        size: node.ratio || '1024x1024',
        n: 1,
        response_format: 'b64_json'
      });
      const item = data.data?.[0] || data.images?.[0] || data.output?.[0] || {};
      const image = item.b64_json
        ? `data:image/png;base64,${item.b64_json}`
        : item.url || item.image_url || (typeof item === 'string' ? item : '');
      if (!image) throw new Error('上游已响应，但没有找到图片数据');
      updateNode(node.id, { status: 'done' });
      const outgoing = edges.find((edge) => edge.from === node.id);
      const result = nodes.find((itemNode) => itemNode.id === outgoing?.to && itemNode.type === 'result');
      if (result) {
        updateNode(result.id, { image, status: 'done', value: `来自 ${settings.model}` });
      } else {
        const resultNode = {
          id: uniqueId('result'),
          type: 'result',
          x: node.x + 390,
          y: node.y + 20,
          title: '结果预览',
          image,
          value: `来自 ${settings.model}`,
          status: 'done'
        };
        setNodes((items) => [...items, resultNode]);
        setEdges((items) => [...items, { id: uniqueId('edge'), from: node.id, to: resultNode.id }]);
      }
      setToast('图片生成完成');
    } catch (error) {
      updateNode(node.id, { status: 'error', error: error.message });
      setToast(error.message);
    }
  };

  const generateText = async (node) => {
    updateNode(node.id, { status: 'loading', error: '' });
    try {
      const data = await relayRequest(settings, settings.chatPath, {
        model: settings.chatModel,
        messages: [{ role: 'user', content: node.value || '请帮我扩写这个创意。' }]
      });
      const content = data.choices?.[0]?.message?.content || data.output_text || data.text;
      if (!content) throw new Error('上游已响应，但没有找到文本结果');
      updateNode(node.id, { status: 'done', value: content });
      setToast('文本生成完成');
    } catch (error) {
      updateNode(node.id, { status: 'error', error: error.message });
      setToast(error.message);
    }
  };

  const exportWorkspace = () => {
    const payload = JSON.stringify({ version: 1, nodes, edges, camera, settings: { ...settings, apiKey: '' } }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `starflow-canvas-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setToast('画布 JSON 已导出');
  };

  const importWorkspace = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)) throw new Error('不是有效的星流画布文件');
      commit(() => {
        setNodes(data.nodes);
        setEdges(data.edges);
      });
      if (data.camera) setCamera(data.camera);
      if (data.settings) setSettings((current) => ({ ...current, ...data.settings, apiKey: current.apiKey }));
      setToast('画布已导入');
    } catch (error) {
      setToast(error.message);
    } finally {
      event.target.value = '';
    }
  };

  const autoLayout = () => {
    const columns = 3;
    commit(() => setNodes((items) => items.map((node, index) => ({
      ...node,
      x: 480 + (index % columns) * 390,
      y: 220 + Math.floor(index / columns) * 410
    }))));
    setCamera({ x: -190, y: -70, zoom: 0.86 });
    setToast('已自动整理节点');
  };

  const resetView = () => setCamera({ x: -190, y: -70, zoom: 0.86 });

  return (
    <main className={light ? 'app' : 'app dark'}>
      <section
        className="canvas"
        ref={canvasRef}
        onPointerDown={onCanvasPointerDown}
        onPointerMove={onCanvasPointerMove}
        onPointerUp={onCanvasPointerUp}
        onPointerCancel={onCanvasPointerUp}
        onDoubleClick={onDoubleClick}
        onWheel={onWheel}
        aria-label="无限画布"
      >
        <div className="grid-layer" style={{
          '--grid-x': `${camera.x}px`,
          '--grid-y': `${camera.y}px`,
          '--grid-size': `${24 * camera.zoom}px`
        }} />

        <div className="world" style={{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})` }}>
          <svg className="connections" aria-hidden="true">
            {edgePaths.map((edge) => (
              <path key={edge.id} d={edge.d} className="connection-path" />
            ))}
            {previewPath && <path d={previewPath} className="connection-path connection-preview" />}
          </svg>
          {nodes.map((node) => (
            <CanvasNode
              key={node.id}
              node={node}
              settings={settings}
              selected={selectedId === node.id}
              connecting={connectingFrom === node.id}
              canAcceptConnection={Boolean(connectingFrom && connectingFrom !== node.id)}
              onSelect={() => setSelectedId(node.id)}
              onChange={(patch) => updateNode(node.id, patch)}
              onDelete={() => deleteNode(node.id)}
              onGenerateImage={() => generateImage(node)}
              onGenerateText={() => generateText(node)}
              onPreviewImage={(src) => setImagePreview({ src, title: node.title })}
              onMeasure={measureNode}
              onPort={(kind) => handlePort(node.id, kind)}
              onConnectionStart={(event) => startConnectionDrag(event, node.id)}
              onPointerDown={(event) => onNodePointerDown(event, node)}
              onPointerMove={onNodePointerMove}
              onPointerUp={onNodePointerUp}
            />
          ))}
        </div>
      </section>

      <header className="project-chip">
        <div className="brand-mark"><Zap size={18} fill="currentColor" /></div>
        <div>
          <strong>星流画布</strong>
          <span>未命名项目 · {nodes.length} 个节点 · {savedAt}</span>
        </div>
      </header>

      <div className="view-switch">
        <div className="view-switch__head"><span>创作视图</span><Boxes size={14} /></div>
        <button className="view-option is-selected">
          <MousePointer2 size={16} />
          <span><strong>无限画布</strong><small>节点创作</small></span>
        </button>
        <button className="view-option" onClick={() => setToast('流程视图会按当前连线自动编排')}>
          <ArrowLeftRight size={16} />
          <span><strong>流程视图</strong><small>连线编排</small></span>
        </button>
      </div>

      <nav className="tool-dock" aria-label="画布工具">
        <IconButton label="添加节点" className="primary-tool" onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setAddMenu({ x: rect.right + 12, y: rect.top, world: screenToWorld(rect.right + 320, rect.top + 120) });
        }}><Plus size={21} /></IconButton>
        <IconButton label="素材库" onClick={() => importRef.current?.click()}><FolderOpen size={19} /></IconButton>
        <IconButton label="自动整理" onClick={autoLayout}><LayoutGrid size={19} /></IconButton>
        <IconButton label="创作助手" onClick={() => addNode('chat')}><Bot size={19} /></IconButton>
        <span className="dock-divider" />
        <IconButton label="撤销" disabled={!history.length} onClick={undo}><Undo2 size={18} /></IconButton>
        <IconButton label="重做" disabled={!future.length} onClick={redo}><Redo2 size={18} /></IconButton>
      </nav>

      <div className="top-actions">
        <IconButton label={light ? '切换为深色主题' : '切换为浅色主题'} onClick={() => setLight((value) => !value)}>
          {light ? <Moon size={19} /> : <Sun size={19} />}
        </IconButton>
        <IconButton label="API 设置" onClick={() => setSettingsOpen(true)}><Settings2 size={19} /></IconButton>
        <button className="export-button" onClick={exportWorkspace}><Download size={17} />导出</button>
      </div>

      <div className="canvas-controls">
        <IconButton label="画布小地图"><Map size={17} /></IconButton>
        <IconButton label="适应画布" onClick={resetView}><Maximize size={17} /></IconButton>
        <IconButton label="缩小" onClick={() => setCamera((view) => ({ ...view, zoom: clamp(view.zoom - 0.1, 0.25, 2) }))}><Minus size={17} /></IconButton>
        <button className="zoom-readout" onClick={resetView}>{Math.round(camera.zoom * 100)}%</button>
        <IconButton label="放大" onClick={() => setCamera((view) => ({ ...view, zoom: clamp(view.zoom + 0.1, 0.25, 2) }))}><Plus size={17} /></IconButton>
      </div>

      <div className="local-status"><span className="status-dot" />本地优先</div>

      {addMenu && (
        <AddMenu
          position={addMenu}
          onClose={() => setAddMenu(null)}
          onAdd={(type) => addNode(type, addMenu.world)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onClose={() => setSettingsOpen(false)}
          onToast={setToast}
        />
      )}

      {imagePreview && (
        <div
          className="image-preview-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setImagePreview(null);
          }}
        >
          <section className="image-preview-dialog" role="dialog" aria-modal="true" aria-label="生成图片放大预览">
            <header>
              <div><Maximize size={17} /><span>{imagePreview.title} · 放大预览</span></div>
              <IconButton label="关闭图片预览" onClick={() => setImagePreview(null)}><X size={18} /></IconButton>
            </header>
            <div className="image-preview-stage">
              <img src={imagePreview.src} alt="AI 生成图片放大预览" />
            </div>
            <footer>双击图片可放大 · 按 Esc 或点击背景关闭</footer>
          </section>
        </div>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
      {connectingFrom && <div className="connection-hint"><Link2 size={15} />拖到或点击目标节点左侧端口完成连线</div>}
      <input ref={importRef} type="file" accept=".json,application/json" hidden onChange={importWorkspace} />
    </main>
  );
}

function CanvasNode({
  node,
  settings,
  selected,
  connecting,
  canAcceptConnection,
  onSelect,
  onChange,
  onDelete,
  onGenerateImage,
  onGenerateText,
  onPreviewImage,
  onMeasure,
  onPort,
  onConnectionStart,
  onPointerDown,
  onPointerMove,
  onPointerUp
}) {
  const meta = NODE_META[node.type];
  const Icon = meta.icon;
  const busy = node.status === 'loading';
  const nodeRef = useRef(null);

  useEffect(() => {
    const element = nodeRef.current;
    if (!element) return undefined;
    const reportSize = () => {
      onMeasure(node.id, {
        width: element.offsetWidth,
        height: element.offsetHeight
      });
    };
    reportSize();
    const observer = new ResizeObserver(reportSize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [node.id, onMeasure]);

  return (
    <article
      ref={nodeRef}
      className={`canvas-node node-${node.type} ${selected ? 'is-selected' : ''} ${connecting ? 'is-connecting' : ''}`}
      style={{ left: node.x, top: node.y }}
      onClick={(event) => { event.stopPropagation(); onSelect(); }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <button
        className={`port port-in ${canAcceptConnection ? 'is-targetable' : ''}`}
        data-node-id={node.id}
        aria-label={`连接到${node.title}`}
        onClick={(event) => { event.stopPropagation(); onPort('in'); }}
      />
      <header className="node-header">
        <span className="node-icon"><Icon size={16} /></span>
        <div>
          <strong>{node.title}</strong>
          <small>{node.status === 'done' ? '已完成' : node.status === 'error' ? '生成失败' : busy ? '生成中…' : '准备就绪'}</small>
        </div>
        <IconButton label={`删除${node.title}`} onClick={(event) => { event.stopPropagation(); onDelete(); }}><Trash2 size={14} /></IconButton>
      </header>

      {node.type === 'note' && (
        <textarea
          className="note-area"
          value={node.value}
          onChange={(event) => onChange({ value: event.target.value })}
          aria-label="灵感内容"
        />
      )}

      {node.type === 'chat' && (
        <div className="node-form">
          <label>文本模型<span>{settings.chatModel}</span></label>
          <textarea
            value={node.value}
            placeholder="输入要扩写、改写或分析的内容…"
            onChange={(event) => onChange({ value: event.target.value })}
          />
          {node.error && <p className="node-error">{node.error}</p>}
          <button className="run-button" disabled={busy} onClick={onGenerateText}>
            {busy ? <LoaderCircle className="spin" size={16} /> : <WandSparkles size={16} />}
            {busy ? '正在生成' : '生成文本'}
          </button>
        </div>
      )}

      {node.type === 'image' && (
        <div className="node-form">
          <label>图片模型<span>{settings.model}</span></label>
          <textarea
            value={node.value}
            placeholder="描述你想生成的画面…"
            onChange={(event) => onChange({ value: event.target.value })}
          />
          <div className="field-row">
            <label>尺寸</label>
            <div className="select-wrap">
              <select value={node.ratio} onChange={(event) => onChange({ ratio: event.target.value })}>
                <option value="1024x1024">1:1 · 1024</option>
                <option value="1536x1024">3:2 · 横向</option>
                <option value="1536x1152">4:3 · 横向</option>
                <option value="1536x864">16:9 · 宽屏</option>
                <option value="1024x1536">2:3 · 竖向</option>
                <option value="1152x1536">3:4 · 竖向</option>
                <option value="864x1536">9:16 · 竖屏</option>
              </select>
              <ChevronDown size={14} />
            </div>
          </div>
          {node.error && <p className="node-error">{node.error}</p>}
          <button className="run-button" disabled={busy || !node.value.trim()} onClick={onGenerateImage}>
            {busy ? <LoaderCircle className="spin" size={16} /> : <Sparkles size={16} />}
            {busy ? '正在生成' : '开始生成'}
          </button>
        </div>
      )}

      {node.type === 'result' && (
        <div className="result-frame">
          {node.image ? (
            <>
              <button
                type="button"
                className="result-preview-trigger"
                aria-label="双击放大生成图片"
                title="双击放大预览"
                onDoubleClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onPreviewImage(node.image);
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  event.stopPropagation();
                  onPreviewImage(node.image);
                }}
              >
                <img src={node.image} alt="AI 生成结果" draggable="false" />
              </button>
              <span className="result-zoom-hint"><Maximize size={13} />双击放大</span>
              <div className="result-meta"><Check size={14} />{node.value || '生成完成'}</div>
            </>
          ) : (
            <div className="empty-result"><ImageIcon size={28} /><span>等待上游结果</span><small>将图片生成节点连接到这里</small></div>
          )}
        </div>
      )}

      <button
        className="port port-out"
        aria-label={`从${node.title}开始连接`}
        onPointerDown={onConnectionStart}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          event.stopPropagation();
          onPort('out');
        }}
      />
    </article>
  );
}

function AddMenu({ position, onClose, onAdd }) {
  return (
    <aside className="add-menu" style={{ left: clamp(position.x, 90, window.innerWidth - 350), top: clamp(position.y, 90, window.innerHeight - 430) }}>
      <header><div><strong>添加节点</strong><span>让想法在画布上流动</span></div><IconButton label="关闭" onClick={onClose}><X size={16} /></IconButton></header>
      <div className="menu-search"><Sparkles size={15} /><span>创作节点</span></div>
      <div className="node-options">
        {Object.entries(NODE_META).map(([type, meta]) => {
          const Icon = meta.icon;
          return (
            <button key={type} onClick={() => onAdd(type)}>
              <span className="option-icon"><Icon size={18} /></span>
              <span><strong>{meta.label}</strong><small>{meta.description}</small></span>
              <Plus size={16} />
            </button>
          );
        })}
      </div>
      <footer><span>双击画布可快速打开</span><kbd>Tab</kbd></footer>
    </aside>
  );
}

function SettingsModal({ settings, onChange, onClose, onToast }) {
  const [checking, setChecking] = useState(false);
  const [models, setModels] = useState([]);
  const [advanced, setAdvanced] = useState(false);

  const patch = (key, value) => onChange((current) => ({ ...current, [key]: value }));

  const checkModels = async () => {
    setChecking(true);
    try {
      const data = await relayRequest(settings, settings.modelsPath, {}, 'GET');
      const list = (data.data || data.models || []).map((item) => typeof item === 'string' ? item : item.id).filter(Boolean);
      setModels(list);
      onToast(list.length ? `已识别 ${list.length} 个模型` : '线路可用，但未返回模型列表');
    } catch (error) {
      onToast(error.message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="settings-head">
          <div>
            <span className="settings-icon"><KeyRound size={19} /></span>
            <div><h2 id="settings-title">中转 API 设置</h2><p>支持 OpenAI 兼容接口，密钥只保存在当前浏览器会话</p></div>
          </div>
          <IconButton label="关闭设置" onClick={onClose}><X size={18} /></IconButton>
        </header>

        <div className="security-note"><Save size={16} /><span><strong>本地代理保护：</strong>请求先发送到本机 Vite 服务，再转发给你的中转地址；导出的画布文件不会包含 API Key。</span></div>

        <div className="settings-section">
          <div className="section-title"><div><strong>线路信息</strong><small>填写你的中转站或自建网关</small></div></div>
          <div className="form-grid">
            <label className="full-field"><span>请求地址</span><input value={settings.baseUrl} onChange={(e) => patch('baseUrl', e.target.value)} placeholder="https://api.example.com/v1" /></label>
            <label className="full-field">
              <span>API Key</span>
              <input
                type="password"
                value={settings.apiKey}
                onChange={(e) => patch('apiKey', e.target.value)}
                onBlur={() => patch('apiKey', normalizeApiKey(settings.apiKey))}
                placeholder="只粘贴 sk-••••••••••••"
                autoComplete="off"
              />
              <small className="field-help">只粘贴 Token 本体；如果复制内容带有“Bearer ”，系统会自动移除。</small>
            </label>
            <label><span>图片模型</span><input value={settings.model} onChange={(e) => patch('model', e.target.value)} list="relay-models" placeholder="gpt-image-1" /></label>
            <label><span>文本模型</span><input value={settings.chatModel} onChange={(e) => patch('chatModel', e.target.value)} list="relay-models" placeholder="gpt-4.1-mini" /></label>
            <datalist id="relay-models">{models.map((model) => <option key={model} value={model} />)}</datalist>
          </div>
          <button className="check-button" onClick={checkModels} disabled={checking || !settings.baseUrl}>
            {checking ? <LoaderCircle className="spin" size={17} /> : <Zap size={17} />}
            {checking ? '正在识别线路' : '一键识别模型'}
          </button>
          {models.length > 0 && <div className="model-preview">{models.slice(0, 8).map((model) => <button key={model} onClick={() => patch(model.includes('image') ? 'model' : 'chatModel', model)}>{model}</button>)}</div>}
        </div>

        <button className="advanced-toggle" onClick={() => setAdvanced((value) => !value)}>
          <Settings2 size={16} />专家设置
          <ChevronDown size={15} className={advanced ? 'is-open' : ''} />
        </button>
        {advanced && (
          <div className="advanced-grid">
            <label><span>模型列表路径</span><input value={settings.modelsPath} onChange={(e) => patch('modelsPath', e.target.value)} /></label>
            <label><span>图片生成路径</span><input value={settings.imagePath} onChange={(e) => patch('imagePath', e.target.value)} /></label>
            <label><span>文本生成路径</span><input value={settings.chatPath} onChange={(e) => patch('chatPath', e.target.value)} /></label>
            <label><span>鉴权 Header</span><input value={settings.authHeader} onChange={(e) => patch('authHeader', e.target.value)} /></label>
          </div>
        )}

        <footer className="settings-footer">
          <div><span className="status-dot" />配置自动保存在本地</div>
          <button className="secondary-button" onClick={onClose}>取消</button>
          <button className="save-button" onClick={() => { onClose(); onToast('API 设置已保存'); }}><Check size={17} />保存并返回画布</button>
        </footer>
      </section>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
