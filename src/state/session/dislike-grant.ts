// The authorization server can regroup or reorder equivalent repo permissions.
export function hasDislikeGrant(scope: string, action: 'create' | 'delete') {
  return scope.split(' ').some(permission => {
    const [resource, query] = permission.split('?')
    const params = new URLSearchParams(query)
    const collections =
      resource === 'repo'
        ? params.getAll('collection')
        : resource.startsWith('repo:')
          ? [resource.slice(5)]
          : []
    const actions = params.getAll('action')
    return (
      (collections.includes('net.bisks.dislike') ||
        collections.includes('*')) &&
      (!actions.length || actions.includes(action))
    )
  })
}
