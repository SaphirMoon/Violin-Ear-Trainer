/**
 * Keeps React from crashing when a browser extension rewrites the page under it.
 *
 * Hover-translate extensions (e.g. TransOver) and page translators replace text nodes with
 * copies or wrap them in their own elements. React still holds the old nodes, so its next
 * `insertBefore(node, oldText)` or `removeChild(oldText)` throws "not a child of this node" and
 * the whole page goes blank. Here such a call degrades instead: the node is appended, or the
 * removal is skipped. The page may look slightly off until the next render, but keeps working.
 * Same approach as suggested in https://github.com/facebook/react/issues/11538.
 */
export function guardAgainstForeignDomChanges(proto: Node = Node.prototype): void {
  const marked = proto as Node & { __vetGuarded?: boolean }
  if (marked.__vetGuarded) return
  marked.__vetGuarded = true

  const removeChild = proto.removeChild
  proto.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) {
      // Moved into a wrapper by the extension: take it out of wherever it is now.
      child.parentNode?.removeChild(child)
      return child
    }
    return removeChild.call(this, child) as T
  }

  const insertBefore = proto.insertBefore
  proto.insertBefore = function <T extends Node>(this: Node, node: T, child: Node | null): T {
    if (child && child.parentNode !== this) return insertBefore.call(this, node, null) as T
    return insertBefore.call(this, node, child) as T
  }
}
