import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, validPage } from '../src/pages/knowledgeGraph/catalog.js';

test('stable deep link, alternate parents and exact legacy aliases', () => {
  const nodes = ['图论','搜索','BFS','队列'].map((name,i) => ({id:i+1,name,sort_order:i}));
  nodes[2].aliases = ['广度优先搜索','breadth first search'];
  const tree = catalog({nodes,edges:[2,1].map(to_concept_id => ({from_concept_id:3,to_concept_id}))});
  assert.deepEqual(tree.roots,[1,2,4]);
  assert.deepEqual(tree.pathTo(3),[1,3]);
  assert.deepEqual(tree.pathTo(3,[2,3]),[2,3]);
  assert.deepEqual(tree.pathTo(3,[4,3]),[1,3]);
  assert.equal(tree.resolveTag('  Breadth   FIRST search ').id,3);
  assert.equal(tree.resolveTag('广度'),null);
  assert.deepEqual(tree.compact([1,3,4,3]),[3,4]);
  assert.deepEqual(tree.pathTo(999),[]);
  assert.equal(validPage(3,40,20),2);
  assert.equal(validPage(2,0,20),1);
});
