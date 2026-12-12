import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import GraphCanvas from '../../components/graph/GraphCanvas.jsx';
import { getConcepts, getConcept } from '../../api/learning.js';
import './KnowledgeGraphPage.css';

const types = { PREREQUISITE: '先修', BROADER: '上位', PART_OF: '组成', RELATED: '相关' };
const reviewText = status => ({ approved: '已审核', rejected: '已拒绝', pending: '待审核' }[status] || '待审核');
const originText = source => ({ manual: '人工', auto: '推断', tag: '标签导入' }[source] || '历史');

export default function KnowledgeGraphPage() {
  const [params, setParams] = useSearchParams();
  const id = params.get('concept') || '';
  const query = params.get('q') || '';
  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const legacyTag = params.get('tag') || '';
  const [catalog, setCatalog] = useState({ items: [], total: 0 });
  const [catalogPage, setCatalogPage] = useState(1);
  const [search, setSearch] = useState(legacyTag);
  const [problemSearch, setProblemSearch] = useState(query);
  const [catalogError, setCatalogError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [detail, setDetail] = useState(null);
  const [enabled, setEnabled] = useState(Object.keys(types));
  const [showInferred, setShowInferred] = useState(true);
  const [view, setView] = useState('graph');

  useEffect(() => {
    const abort = new AbortController();
    const timer = setTimeout(() => {
      setCatalogLoading(true); setCatalogError('');
      getConcepts({ q: search, page: catalogPage, signal: abort.signal })
        .then(setCatalog).catch(e => { if (e.name !== 'AbortError') setCatalogError(e.message); })
        .finally(() => { if (!abort.signal.aborted) setCatalogLoading(false); });
    }, 180);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [search, catalogPage, refresh]);
  useEffect(() => {
    if (!id && catalog.items.length) setParams({ concept: String(catalog.items[0].id) }, { replace: true });
  }, [id, catalog, setParams]);
  useEffect(() => { setProblemSearch(query); }, [query]);
  useEffect(() => {
    const abort = new AbortController();
    setDetail(null); setError('');
    if (!id) { setLoading(false); return () => abort.abort(); }
    setLoading(true);
    getConcept({ id, q: query, page, signal: abort.signal })
      .then(setDetail).catch(e => { if (e.name !== 'AbortError') setError(e.message); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [id, query, page, refresh]);

  const navigateConcept = useCallback(nextId => setParams({ concept: String(nextId) }), [setParams]);
  const nodes = useMemo(() => detail?.nodes || [], [detail]);
  const edges = useMemo(() => (detail?.edges || []).filter(e => enabled.includes(e.edge_type) && e.review_status !== 'rejected' && (showInferred || (e.source === 'manual' && e.review_status === 'approved'))), [detail, enabled, showInferred]);
  const concept = detail?.concept;
  const names = useMemo(() => new Map(nodes.map(n => [n.id, n.name])), [nodes]);
  const updatePage = next => setParams({ concept: id, ...(query ? { q: query } : {}), page: String(next) });

  return <main className="knowledge-page">
    <header className="knowledge-heading"><h1>知识图谱</h1><span>探索概念关系与练习内容</span></header>
    <div className="knowledge-workspace">
      <aside className="knowledge-topics" aria-labelledby="knowledge-topics-heading">
        <div className="knowledge-topic-heading"><h2 id="knowledge-topics-heading">知识概念</h2><span>{catalog.total}</span></div>
        <div className="knowledge-topic-search"><Form.Control aria-label="搜索概念或别名" placeholder="搜索概念或别名" value={search} onChange={e => { setSearch(e.target.value); setCatalogPage(1); }} /></div>
        {catalogError && <Alert variant="danger">{catalogError}</Alert>}
        {catalogLoading ? <div className="knowledge-topic-loading"><Spinner size="sm" /> 读取中…</div> : <nav className="knowledge-tag-list" aria-label="选择知识概念">{catalog.items.map(item => <button type="button" key={item.id} aria-pressed={id === String(item.id)} className={id === String(item.id) ? 'selected' : ''} onClick={() => navigateConcept(item.id)}><span>{item.name}</span><small>{item.question_count}</small></button>)}</nav>}
        {!catalogLoading && catalog.items.length === 0 && <p className="knowledge-no-topics">没有匹配的概念。</p>}
        {catalog.total > 120 && <div className="knowledge-catalog-pages"><button disabled={catalogPage <= 1} onClick={() => setCatalogPage(p => p - 1)}>上一页</button><span>{catalogPage}</span><button disabled={catalogPage * 120 >= catalog.total} onClick={() => setCatalogPage(p => p + 1)}>下一页</button></div>}
      </aside>
      <section className="knowledge-content" aria-label="概念关系与练习">
        <div className="knowledge-toolbar"><div><h2>{concept?.name || '知识概念'}</h2><p>{detail ? `${detail.total_questions} 道练习 · ${nodes.length} 个概念 · ${edges.length} 条关系` : '选择概念查看详情'}</p></div><Button variant="outline-secondary" onClick={() => setRefresh(v => v + 1)} disabled={loading}>刷新</Button></div>
        {error && <Alert variant="danger">{error}</Alert>}
        {detail?.truncated && <Alert variant="info">概念关系较多，当前展示部分直接关系。</Alert>}
        <div className="knowledge-controls">
          <div className="knowledge-type-filters">{Object.entries(types).map(([type, label]) => <Form.Check inline key={type} id={`concept-type-${type}`} label={label} checked={enabled.includes(type)} onChange={e => setEnabled(old => e.target.checked ? [...old, type] : old.filter(t => t !== type))} />)}<Form.Check inline id="concept-inferred" label="显示待审核与推断关系" checked={showInferred} onChange={e => setShowInferred(e.target.checked)} /></div>
          <div className="knowledge-view-switch"><button type="button" aria-pressed={view === 'graph'} onClick={() => setView('graph')}>概念关系</button><button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>覆盖题目</button></div>
        </div>
        {loading ? <div className="knowledge-loading"><Spinner size="sm" /> 正在读取概念…</div> : detail && <>
          <div className="knowledge-layout">
            <section className={view === 'graph' ? 'knowledge-board' : 'knowledge-practice'} aria-label={view === 'graph' ? '概念关系图' : '概念练习题目'}>
              {view === 'graph' ? <GraphCanvas nodes={nodes} edges={edges} rootId={id} selectedId={id} onSelect={navigateConcept} nodeKind="concept" /> : <>
                <form className="knowledge-practice-search" onSubmit={e => { e.preventDefault(); setParams({ concept: id, ...(problemSearch.trim() ? { q: problemSearch.trim() } : {}) }); }}><Form.Control aria-label="筛选覆盖题目" placeholder="题号或标题" value={problemSearch} maxLength={200} onChange={e => setProblemSearch(e.target.value)} /><Button type="submit" variant="outline-secondary">筛选</Button></form>
                <div className="knowledge-practice-list">{detail.questions.map(q => <Link key={q.question_pk} to={`/problem/${q.question_pk}`}><small>{q.business_id} · {q.difficulty}</small><strong>{q.title}</strong><span>{originText(q.source)} · {reviewText(q.review_status)} · 权重 {q.weight} · 置信度 {Math.round(q.confidence * 100)}%</span></Link>)}</div>
                {detail.questions.length === 0 && <p className="knowledge-empty">没有匹配的已发布练习。</p>}
                {detail.total_questions > detail.page_size && <nav className="knowledge-pagination" aria-label="覆盖题目分页"><Button variant="outline-secondary" disabled={page <= 1} onClick={() => updatePage(page - 1)}>上一页</Button><span>第 {page} / {Math.ceil(detail.total_questions / detail.page_size)} 页</span><Button variant="outline-secondary" disabled={page * detail.page_size >= detail.total_questions} onClick={() => updatePage(page + 1)}>下一页</Button></nav>}
              </>}
            </section>
            <aside className="knowledge-detail"><h3>概念详情 · {reviewText(concept.review_status)}</h3><h2>{concept.name}</h2><p>{concept.definition || '概念定义待补充。'}</p><dl><div><dt>别名</dt><dd>{detail.aliases.filter(a => a !== concept.name.toLowerCase()).join('、') || '—'}</dd></div><div><dt>练习</dt><dd><button type="button" className="knowledge-text-button" onClick={() => setView('list')}>{detail.total_questions} 道覆盖题目</button></dd></div></dl>
              <div className="knowledge-mastery"><h3>我的学习记录</h3>{detail.state ? <><strong>掌握度 {Math.round(detail.state.mastery * 100)}%</strong><p>{detail.state.attempts} 次提交 · {detail.state.wrong_attempts} 次 WA · {detail.state.solved_count} 道已解</p><small>最近尝试：{new Date(detail.state.last_attempt_at).toLocaleString('zh-CN')}</small></> : <p className="knowledge-muted">暂无个人学习证据，完成练习后生成记录。</p>}</div>
            </aside>
          </div>
          <div className="knowledge-relations"><h3>直接关系</h3><p className="knowledge-muted">实线表示人工审核关系，虚线表示待审核或推断关系；箭头由先修指向后续、由具体指向上位、由部分指向整体。</p>{edges.length === 0 ? <p className="knowledge-muted">暂无概念关系，仍可查看覆盖题目。</p> : <ul>{edges.map(e => <li key={e.id}><button type="button" onClick={() => navigateConcept(e.from_concept_id)}>{names.get(e.from_concept_id)}</button><span>{types[e.edge_type]}{e.edge_type === 'RELATED' ? ' ↔ ' : ' → '}</span><button type="button" onClick={() => navigateConcept(e.to_concept_id)}>{names.get(e.to_concept_id)}</button><small>{originText(e.source)} · {reviewText(e.review_status)} · 置信度 {Math.round(e.confidence * 100)}%</small></li>)}</ul>}</div>
        </>}
      </section>
    </div>
  </main>;
}
