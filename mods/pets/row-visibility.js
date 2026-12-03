// Count only layout blocks that can currently offer a way to undo a fold.
function shown(node, mod) {
  if (!node || typeof node !== 'object' || node.hidden) return false;
  if (node.content?.mod === mod) return true;
  let children = Array.isArray(node.children) ? node.children : [];
  if (node.type === 'stack') {
    const visible = children.filter((c) => c && !c.hidden);
    children = [visible.find((c) => c.id === node.active) ?? visible[0], node.header];
  }
  return [...children, ...(Array.isArray(node.floating) ? node.floating : [])].some((child) => shown(child, mod));
}

// Agent and helper addresses are bare terminal IDs locally and machine/id remotely.
// A source advertises a shared array of machine names (null is This computer).
export function rowFilter(source, layout, readShared) {
  if (typeof source?.key !== 'string' || !source.key || typeof source.mod !== 'string' || !source.mod) return null;
  const value = readShared(source.key);
  if (!Array.isArray(value) || !value.length || value.some((m) => m !== null && typeof m !== 'string')) return null;
  if (!shown(layout, source.mod)) return null;
  const folded = new Set(value);
  return ({ address }) => {
    const slash = address.indexOf('/');
    return !folded.has(slash < 0 ? null : address.slice(0, slash));
  };
}

// Every agent is on a folded machine: the list is empty, though agents exist (filter: rowFilter's).
export const allHidden = (list, filter) => Boolean(filter) && list.length > 0 && !list.some(filter);
