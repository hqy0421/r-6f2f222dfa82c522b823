import { indexCards } from '../manuscript/edition.mjs'
import { mutationCost } from '../measure/mutations.mjs'
import { pressLimit } from '../measure/compare.mjs'
import { readLayout } from '../measure/layout.mjs'
import { kindLabel } from '../press/primitives.mjs'

export function signoffList(desk, edition) {
  const known = indexCards(edition)
  return Array.from(desk.signoffs.values(), proof => {
    const current = known.get(proof.id)?.card ?? null
    const status = !current ? 'removed' : current.kind !== proof.kind ? 'retype' : 'valid'
    return {
      ...proof,
      status,
      accepted: status === 'valid',
      current: current?.title ?? null,
      currentKind: current?.kind ?? null
    }
  })
}

export function pressCheck(desk, edition, report) {
  const causes = []
  const signoffs = signoffList(desk, edition)
  if (!report) {
    causes.push({ category: '计量', text: '先应用来稿并生成 DOM 实验记录。' })
  } else {
    const cost = mutationCost(report.measurements.mutations)
    const limit = pressLimit(report.mode)
    if (cost > limit) {
      causes.push({ category: '计量', text: '直接 DOM 改动 ' + cost + ' 超出限额 ' + limit + '。' })
    }
  }
  for (const item of signoffs) {
    if (item.status === 'removed') {
      causes.push({ category: '签核', text: item.title + ' 已移出印版，需撤回签核。' })
    } else if (item.status === 'retype') {
      causes.push({
        category: '签核',
        text: item.title + ' 已换型（' + kindLabel(item.kind) + ' → ' + kindLabel(item.currentKind) +
          '），旧签核待重签。'
      })
    }
  }
  return {
    causes,
    signoffs,
    passed: causes.length === 0,
    revision: edition.revision
  }
}

export function overflowList(board) {
  const view = readLayout(board)
  return {
    width: view.width,
    spots: view.clipped.map(item => ({
      ...item,
      title: board.card(item.id)?.querySelector('h3').textContent ?? item.id
    }))
  }
}
