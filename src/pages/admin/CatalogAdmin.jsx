import { useEffect, useState } from 'react';
import { Select } from 'antd';
import { Link } from 'react-router-dom';
import { getGlobalMap, saveConcept } from '../../api/learning.js';
import { catalog } from '../knowledgeGraph/catalog.js';

const empty = { name:'', definition:'', kind:'skill', sort_order:0, parent_ids:[] };

export default function CatalogAdmin() {
  const [map,setMap] = useState(null);
  const [form,setForm] = useState(empty);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    getGlobalMap(abort.signal).then(setMap).catch(e => { if (!abort.signal.aborted) setError(e.message); });
    return () => abort.abort();
  }, []);
  const tree = catalog(map);
  const options = tree.nodes.map(n => ({ value:n.id, label:tree.pathTo(n.id).map(id => tree.byId.get(id).name).join(' / ') }));
  const select = id => {
    const node = tree.byId.get(id);
    setForm(node ? { ...node, parent_ids:tree.parents.get(id) } : empty);
    setError(''); setMessage('');
  };
  const patch = data => setForm(prev => ({...prev,...data}));
  async function submit(event) {
    event.preventDefault();
    setError('');setMessage('');setBusy(true);
    try {
      const {id,name,definition,kind,sort_order,parent_ids} = form;
      const saved = await saveConcept({id,name,definition,kind,sort_order,parent_ids,
        aliases:(form.extra || '').split(/[,，]/).map(s => s.trim()).filter(Boolean)});
      const next = await getGlobalMap();
      setMap(next);
      setForm({...next.nodes.find(n => n.id === saved.id),parent_ids:catalog(next).parents.get(saved.id)});
      setMessage('已保存，知识地图已更新。');
    } catch(e) { setError(e.message); }
    finally {setBusy(false);}
  }
  return <main className="container py-4" style={{maxWidth:900}}>
    <div className="d-flex align-items-center justify-content-between mb-4"><h2>知识目录</h2><Link to="/graph">查看知识地图</Link></div>
    {error && <p role="alert" className="alert alert-danger">{error}</p>}
    {message && <p role="status" className="alert alert-success">{message}</p>}
    <div className="d-flex gap-3 mb-3">
      <Select className="flex-grow-1" showSearch aria-label="查找目录" optionFilterProp="label" options={options} value={form.id} onChange={select} placeholder="选择已有分类或知识点" disabled={busy}/>
      <button className="btn btn-outline-primary" disabled={busy} onClick={() => select()}>新增节点</button>
    </div>
    <form onSubmit={submit} className="bg-white border rounded p-4">
      <fieldset disabled={busy || !map} className="d-grid gap-3">
        <label>名称<input className="form-control" required maxLength={128} value={form.name} onChange={e => patch({name:e.target.value})}/></label>
        <div className="d-flex gap-3">
          <label className="flex-fill">类型<select className="form-select" value={form.kind} onChange={e => patch({kind:e.target.value})}>
            <option value="domain">大类</option><option value="family">小类</option><option value="skill">知识点</option>
          </select></label>
          <label>排序<input className="form-control" type="number" required value={form.sort_order} onChange={e => patch({sort_order:Number(e.target.value)})}/></label>
        </div>
        <div>上级分类
          <Select aria-label="上级分类" className="w-100" mode="multiple" allowClear showSearch optionFilterProp="label" disabled={busy || !map}
            value={form.parent_ids} onChange={parent_ids => patch({parent_ids})} options={options.filter(o => o.value !== form.id)} placeholder="留空时作为顶层分类"/>
          {form.id && <small>此分支覆盖 {form.question_count} 道公开题。调整上级会改变相应路径的题量和进度，保留其他上级即可保留原路径。</small>}
        </div>
        <label>定义<textarea className="form-control" rows={3} value={form.definition || ''} onChange={e => patch({definition:e.target.value})}/></label>
        <label>补充别名<input className="form-control" placeholder="逗号分隔，旧名称自动保留" value={form.extra || ''} onChange={e => patch({extra:e.target.value})}/>
          {form.aliases && <small>已有别名及标识 · {form.aliases.join('、')}</small>}</label>
        <button className="btn btn-primary">{busy ? '保存中…' : form.id ? '保存修改' : '创建节点'}</button>
      </fieldset>
    </form>
  </main>;
}
