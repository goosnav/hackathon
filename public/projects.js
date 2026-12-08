export function projectId(player) {
  return player.team ? 'team-' + player.team : player.id
}

export function projects(players) {
  const groups = new Map()
  for (const player of players) {
    const id = projectId(player)
    if (!groups.has(id)) groups.set(id, { id, members: [] })
    groups.get(id).members.push(player)
  }
  return [...groups.values()].map(({ id, members }) => {
    const names = members.map((m) => m.name).join(', ')
    const team = members[0].team
    const late = members.some((m) => m.late)
    const name = team ? 'Team ' + team + ' · ' + names : names
    return { id, members, late, name: name + (late ? ' · Late' : '') }
  })
}
