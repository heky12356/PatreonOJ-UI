import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getGlobalMap, getBranchQuestions } from '../../api/learning.js';
import useCurrentUserUuid from '../../hooks/useCurrentUserUuid.js';
import { catalog, validPage } from './catalog.js';
import ConceptNetwork from './ConceptNetwork.jsx';
import './KnowledgeGraphPage.css';

export default function KnowledgeGraphPage() {
  const user = useCurrentUserUuid();
  return <PracticeMap key={user} />;
}

function progress(node, total = node.question_count) {
  return node.solved_count == null ? total + ' 题' : node.solved_count + ' / ' + total;
}

function PracticeMap() {
  const [params,setParams] = useSearchParams();
  const [map,setMap] = useState(null);
  const [error,setError] = useState('');
  const [retry,setRetry] = useState(0);
  const [opened,setOpened] = useState({});
  const tree = useMemo(() => catalog(map),[map]);
  const network = params.get('view') === 'graph';
  function changeView(graph) {
    const next = new URLSearchParams(params);
    if (graph) next.set('view','graph'); else next.delete('view');
    setParams(next,{replace:true});
  }
  const key = params.get('concept');
  const tag = !key && params.get('tag');
  const node = tree.nodes.find(n => n.key === key);
  const legacy = tag && tree.resolveTag(tag);
  const path = tree.pathTo(node?.id,(params.get('path') || '').split('.').map(Number));
  const pathKey = path.join('.');
  const logged = map?.solved_count != null;
  const page = Math.min(100000, Math.max(1,parseInt(params.get('page'),10) || 1));
  const difficulty = params.get('difficulty') || '';
  const status = logged ? params.get('status') || 'all' : 'all';
  useEffect(() => {
    const abort = new AbortController();
    setError('');
    getGlobalMap(abort.signal).then(data => {if (!abort.signal.aborted) setMap(data);})
      .catch(e => { if (!abort.signal.aborted) setError(e.message); });
    return () => abort.abort();
  },[retry]);
  useEffect(() => {
    if (!legacy) return;
    const next = new URLSearchParams(params);
    next.delete('tag'); next.set('concept',legacy.key);
    setParams(next,{replace:true});
  },[legacy,params,setParams]);
  useEffect(() => {
    setOpened(old => {
      const next = {...old};
      const ids = pathKey.split('.');
      for (let i=1;i<ids.length;i++) next[ids.slice(0,i).join('.')] = true;
      return next;
    });
  },[pathKey]);
  function select(ids) {
    const view = network ? {view:'graph'} : {};
    if (!ids.length) { setParams(view); return; }
    if (ids.join('.') === pathKey) return;
    setParams({...view,concept:tree.byId.get(ids.at(-1)).key,path:ids.join('.'),page:'1'});
  }
  function render(id,prev = []) {
    if (prev.includes(id)) return null;
    const ids = [...prev,id], token = ids.join('.');
    const n = tree.byId.get(id), children = tree.children.get(id);
    return <li key={id}>
      <div className={token === pathKey ? 'km-active' : ''}>
        {children.length ? <button className="km-arrow" aria-label={'展开或收起' + n.name} aria-expanded={!!opened[token]}
          onClick={() => setOpened(old => ({...old,[token]:!old[token]}))}>{opened[token] ? '▾' : '▸'}</button> : <span className="km-arrow" />}
        <button className="km-name" onClick={() => select(ids)}>{n.name}<small>{progress(n)}</small></button>
      </div>
      {opened[token] && <ul>{children.map(c => render(c,ids))}</ul>}
    </li>;
  }
  return <main className="knowledge-page">
    <header className="knowledge-heading"><h1>知识地图</h1>
      {map && <span>{logged ? '已通过 ' : '已归类 '}{progress(map,map.total_questions)}</span>}
      <div className="kn-switch" role="group" aria-label="地图样式">
        <button aria-pressed={!network} onClick={() => changeView(false)}><i className="bi bi-list-ul" /> 目录</button>
        <button aria-pressed={network} onClick={() => changeView(true)}><i className="bi bi-diagram-3" /> 图谱</button>
      </div>
    </header>
    {error ? <p role="alert">{error} <button onClick={() => setRetry(retry+1)}>重试</button></p> :
      !map ? <p>正在加载目录…</p> :
      <div className={'km-layout' + (node ? ' km-selected' : '') + (network ? ' kn-layout' : '')}>
        {network ? <ConceptNetwork tree={tree} path={path} onSelect={select} total={progress(map,map.total_questions)} /> :
        <nav className="km-menu" aria-label="知识分类">
          <button className="km-top" onClick={() => select([])}>全部分类</button>
          <ul>{tree.roots.map(id => render(id))}</ul>
          {!tree.roots.length && <p>暂无分类</p>}
        </nav>}
        <section className="km-detail">
          {!node ? <>
            {(key || tag) && !legacy && <p role="alert">找不到对应分类，请重新选择。 <button onClick={() => select([])}>返回全部分类</button></p>}
            <h2>按分类练习</h2>
            <p>{network ? '选择图中的分类，查看下级知识点和分支题单。' : '点击箭头展开子类，点击名称查看该分类及下级的全部题目。'}</p>
            {tree.roots.map(id => {
              const root = tree.byId.get(id);
              return <button key={id} className="km-overview" onClick={() => select([id])}>
                <strong>{root.name}</strong>
                {logged && root.question_count > 0 && <progress max={root.question_count} value={root.solved_count} />}
                <span>{progress(root)}</span>
              </button>;
            })}
          </> : <>
            <div className="km-crumb"><button onClick={() => select([])}>全部分类</button>
              {path.map((id,i) => <span key={id}> / <button onClick={() => select(path.slice(0,i+1))}>{tree.byId.get(id).name}</button></span>)}</div>
            <h2>{node.name} <small>{progress(node)}</small></h2>
            {node.definition && <p>{node.definition}</p>}
            <div className="km-mobile">
              {!network && <button onClick={() => select(path.slice(0,-1))}>← 返回上级</button>}
              {tree.children.get(node.id).map(id => <button key={id} onClick={() => select([...path,id])}>{tree.byId.get(id).name} ›</button>)}
            </div>
            <QuestionList key={JSON.stringify([key,page,difficulty,status])} {...{node,page,difficulty,status,logged}} />
          </>}
        </section>
      </div>}
  </main>;
}

function QuestionList({node,page,difficulty,status,logged}) {
  const [params,setParams] = useSearchParams();
  const [data,setData] = useState(null);
  const [error,setError] = useState('');
  const [retry,setRetry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setError('');
    getBranchQuestions(node.key,{page,difficulty,status},abort.signal).then(result => {
      if (abort.signal.aborted) return;
      const safe = validPage(page,result.total,result.page_size);
      if (safe !== page) {
        const next = new URLSearchParams(params); next.set('page',safe);
        setParams(next,{replace:true});
      } else setData(result);
    }).catch(e => { if (!abort.signal.aborted) setError(e.message); });
    return () => abort.abort();
  },[node.key,page,difficulty,status,params,setParams,retry]);
  function update(name,value) {
    const next = new URLSearchParams(params);
    next.set('page','1');
    if (value) next.set(name,value); else next.delete(name);
    setParams(next);
  }
  return <>
    <div className="km-filters">
      <select aria-label="难度" value={difficulty} onChange={e => update('difficulty',e.target.value)}>
        <option value="">全部难度</option>{['简单','中等','困难'].map(d => <option key={d}>{d}</option>)}
      </select>
      {logged && <select aria-label="通过状态" value={status} onChange={e => update('status',e.target.value)}>
        <option value="all">全部状态</option><option value="solved">已通过</option><option value="unsolved">未通过</option>
      </select>}
      {data && <span>共 {data.total} 题</span>}
    </div>
    {error ? <p role="alert">{error} <button onClick={() => setRetry(retry+1)}>重试</button></p> :
      !data ? <p>正在加载题单…</p> : !data.total ? <p>{node.question_count ? '没有符合筛选条件的题目' : '暂无公开题目'}</p> :
      <>
        {data.items.map(q => <Link className="km-row" key={q.id} to={'/problem/'+q.id} state={{fromMap:true}}>
          <small title={q.question_id}>{q.question_id}</small><span>{q.title}</span>
          <small>{q.difficulty}</small>{q.solved != null && <small className={q.solved ? 'km-solved' : ''}>{q.solved ? '已通过' : '未通过'}</small>}
        </Link>)}
        {data.total > data.page_size && <div className="km-pages">
          <button disabled={page<=1} onClick={() => update('page',page-1)}>上一页</button>
          {page} / {Math.ceil(data.total/data.page_size)}
          <button disabled={page*data.page_size>=data.total} onClick={() => update('page',page+1)}>下一页</button>
        </div>}
      </>}
  </>;
}
