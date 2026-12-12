import { useEffect, useRef, useState } from 'react';
import { select as d3select, zoom, zoomIdentity } from 'd3';

const palette = ['#356da0','#28776e','#8a507e','#aa622c','#645ba6','#397b98'];
const title = n => n.name + ' · ' + (n.solved_count == null ? n.question_count + ' 题' : n.solved_count + ' / ' + n.question_count);
const brief = (s,limit) => Array.from(s).length > limit ? Array.from(s).slice(0,limit-1).join('')+'…' : s;

function Vertex({ x, y, r, color, name, count, onClick, active, tiny = false }) {
  return <g className="kn-vertex" role="button" tabIndex={0} aria-label={name}
    transform={`translate(${x},${y})`} style={{'--branch':color}}
    onClick={onClick} onKeyDown={e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }
    }}>
    <title>{count ? name+' · '+count : name}</title>
    <circle className="kn-halo" r={r+5} fill={color} opacity={active ? 0.19 : 0.08}/>
    <circle r={r} fill={active || tiny ? color : 'white'} stroke={color} strokeWidth={tiny ? 1 : 2}/>
    {!tiny && <g fill={active ? 'white' : color} textAnchor="middle">
      <text y={-3} fontWeight="600" fontSize={name.length>5 ? 13 : 16}>{brief(name,7)}</text>
      <text y={18} fontSize={13}>{count}</text>
    </g>}
  </g>;
}

export default function ConceptNetwork({tree,path,onSelect,total}) {
  const svg = useRef(null);
  const layer = useRef(null);
  const zoomer = useRef(null);
  const [width,setWidth] = useState(900);
  const [scale,setScale] = useState(1);
  const [hint,setHint] = useState('');
  const current = path.at(-1);
  const leaf = current && !tree.children.get(current).length;
  const focus = leaf ? path.slice(0,-1) : path;
  const center = tree.byId.get(focus.at(-1));
  const branches = center ? tree.children.get(center.id) : tree.roots;
  const colors = id => palette[Math.max(0,tree.roots.indexOf(focus[0] || id)) % palette.length];
  const small = width < 540;
  const w = Math.max(440,width);
  const h = Math.max(small ? 520 : 550,Math.ceil(branches.length/2)*112+90);
  const radius = small ? 42 : 48;
  const count = n => n.solved_count == null ? n.question_count + ' 题' : n.solved_count + ' / ' + n.question_count;
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(svg.current);
    return () => observer.disconnect();
  },[]);
  useEffect(() => {
    const canvas = d3select(svg.current);
    const z = zoom().scaleExtent([0.55,3.2]).on('zoom', event => {
      d3select(layer.current).attr('transform',event.transform);
      setScale(event.transform.k);
    });
    zoomer.current = z;
    canvas.call(z).on('dblclick.zoom',null).call(z.transform,zoomIdentity);
    setHint('');
    return () => {canvas.on('.zoom',null);};
  },[current,w,h]);
  function zoomBy(factor) {
    const view = d3select(svg.current);
    if (!factor) view.call(zoomer.current.transform,zoomIdentity);
    else view.call(zoomer.current.scaleBy,factor,[0,0]);
  }
  function ring(id,i) {
    const right = i % 2 === 0;
    const side = right ? 1 : -1;
    const rows = Math.ceil((branches.length - (right ? 0 : 1))/2);
    const t = rows === 1 ? 0 : (Math.floor(i/2)/(rows-1)-0.5)*2;
    const x = side * (w/2 - (small ? 75 : 108)) * (1 - 0.31*t*t);
    const y = t * (h/2 - (small ? 87 : 94));
    const color = colors(id);
    const node = tree.byId.get(id);
    const children = tree.children.get(id);
    const next = [...focus,id];
    const angle = Math.atan2(y,x);
    return <g key={id} onMouseLeave={() => setHint('')}>
      <path d={`M0,0 Q${x*0.57},${y*0.08} ${x},${y}`} stroke={color} opacity={0.46} fill="none" strokeWidth={2}/>
      {children.map((child,j) => {
        const a = angle + (j-(children.length-1)/2)*Math.min(0.27,1.85/Math.max(1,children.length-1));
        const reach = radius+(small ? 19 : 28);
        const px = x + reach*Math.cos(a), py = y + reach*Math.sin(a);
        const sub = tree.byId.get(child);
        return <g key={child} onMouseEnter={() => setHint(title(sub))} onFocus={() => setHint(title(sub))}>
          <line x1={x} y1={y} x2={px} y2={py} stroke={color} opacity=".45" />
          <Vertex x={px} y={py} r={5} tiny name={sub.name} color={color} onClick={() => onSelect([...next,child])}/>
        </g>;
      })}
      <g onMouseEnter={() => setHint(title(node))} onFocus={() => setHint(title(node))}>
        <Vertex {...{x,y,color}} r={radius} active={current===id} name={node.name} count={count(node)} onClick={() => onSelect(next)}/>
      </g>
    </g>;
  }
  return <section className="kn-board" aria-label="知识图谱">
    <div className="kn-bar">
      <button disabled={!current} onClick={() => onSelect(path.slice(0,-1))}>← 上一级</button>
      <button onClick={() => onSelect([])}>全图</button>
      <div className="kn-zoom">
        <button aria-label="缩小" onClick={() => zoomBy(.8)}>−</button>
        <button aria-label="复位" title="复位" onClick={() => zoomBy(0)}>{Math.round(scale*100)}%</button>
        <button aria-label="放大" onClick={() => zoomBy(1.25)}>＋</button>
      </div>
    </div>
    <svg ref={svg} viewBox={[-w/2,-h/2,w,h].join(' ')} aria-label="拖动平移，滚轮或双指缩放">
      <g ref={layer}>
        {branches.map(ring)}
        <Vertex x={0} y={0} r={small ? 52 : 58} active color="var(--ink)" name={center?.name || '全部知识'}
          count={center ? count(center) : total} onClick={() => center ? onSelect(focus) : zoomBy(0)} />
      </g>
    </svg>
    <div className="kn-hint">{hint || '点击节点查看题目，小圆点代表下级知识点。拖动平移，滚轮或双指缩放。'}</div>
  </section>;
}
