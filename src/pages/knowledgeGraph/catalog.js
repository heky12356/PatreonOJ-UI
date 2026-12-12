const normalized = value => String(value).trim().replace(/\s+/g, ' ').toLowerCase();

export function catalog(map) {
  const nodes = map?.nodes || [];
  const byId = new Map(nodes.map(node => [node.id, node]));
  const parents = new Map(nodes.map(n => [n.id, []]));
  const children = new Map(nodes.map(n => [n.id, []]));
  for (const {from_concept_id: child, to_concept_id: parent} of map?.edges || []) {
    if (!byId.has(child) || !byId.has(parent)) continue;
    parents.get(child).push(parent);
    children.get(parent).push(child);
  }
  const order = (a,b) => byId.get(a).sort_order - byId.get(b).sort_order || a-b;
  for (const ids of [...parents.values(), ...children.values()]) ids.sort(order);
  const roots = nodes.filter(n => !parents.get(n.id).length).map(n => n.id);
  function pathTo(id, preferred = []) {
    if (!byId.has(id)) return [];
    if (preferred.at(-1) === id && roots.includes(preferred[0]) &&
      preferred.every((n,i) => !i || parents.get(n)?.includes(preferred[i-1]))) return preferred;
    const path = [];
    while (id && !path.includes(id)) {
      path.unshift(id);
      id = parents.get(id)[0];
    }
    return path;
  }
  function resolveTag(tag) {
    const hits = nodes.filter(n => [n.name, ...(n.aliases || [])].some(s => normalized(s) === normalized(tag)));
    return hits.length === 1 ? hits[0] : null;
  }
  function compact(ids) {
    const ancestors = new Set();
    function visit(id) {
      for (const parent of parents.get(id) || []) {
        if (!ancestors.has(parent)) { ancestors.add(parent); visit(parent); }
      }
    }
    ids.forEach(visit);
    return [...new Set(ids)].filter(id => !ancestors.has(id));
  }
  return {nodes, byId, parents, children, roots, pathTo, resolveTag, compact};
}
export function validPage(page, total, size) {
  return Math.max(1, Math.min(page, Math.ceil(total / size)));
}
