import { useEffect, useState } from 'react';
import { Select } from 'antd';
import { getGlobalMap } from '../../api/learning.js';
import { catalog } from '../../pages/knowledgeGraph/catalog.js';

export default function ConceptPicker({ value, onChange, tags, manual, original = [] }) {
  const [map,setMap] = useState(null);
  const [error,setError] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    getGlobalMap(abort.signal).then(setMap).catch(() => { if (!abort.signal.aborted) setError(true); });
    return () => abort.abort();
  }, []);
  const tree = catalog(map);
  const tokens = (tags || '').split(/[,，;；|、\\\n]/).map(t => t.trim()).filter(Boolean);
  const inferred = tokens.map(t => tree.resolveTag(t)?.id).filter(Boolean);
  const automatic = value === 'auto' || (value === undefined && !manual);
  const ids = automatic ? tree.compact(inferred) : value ?? original;
  const options = tree.nodes.map(n => ({
    value: n.id, label: tree.pathTo(n.id).map(id => tree.byId.get(id).name).join(' / '),
    search: [n.name, ...(n.aliases || [])].join(' ').toLowerCase()
  }));
  return <fieldset className="my-3">
    <legend className="fs-6 fw-semibold">知识地图</legend>
    <div className="d-flex gap-3 mb-2">
      <label><input type="radio" checked={automatic} onChange={() => onChange('auto')} /> 按标签自动归类</label>
      <label><input type="radio" checked={!automatic} disabled={!map} onChange={() => onChange(ids)} /> 人工指定</label>
    </div>
    {error ? <p role="alert">目录加载失败，原有选择将保留。请刷新后再调整。</p> : !map ? '正在读取目录…' :
      automatic ? <div className="text-secondary small">{tokens.length ? tokens.map(t => tree.resolveTag(t)?.name || t + '（发布时新建）').join('、') : '填写标签后自动归类，不需要另行确认。'}</div> :
      <><Select className="w-100" mode="multiple" aria-label="选择知识点" allowClear showSearch
        placeholder="搜索知识点或别名" value={ids} options={options}
        filterOption={(term,o) => (o.search + ' ' + o.label.toLowerCase()).includes(term.trim().toLowerCase())}
        onChange={next => onChange(tree.compact(next))} />
      <small className="text-secondary">子类已覆盖上级。清空后保持未归类，切回自动模式可重新按标签生成。</small></>}
  </fieldset>;
}
