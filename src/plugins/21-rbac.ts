import fastifyPlugin from 'fastify-plugin'

// RBAC plugin removed - using simple role-based auth now
export default fastifyPlugin(async fastify => {
    // No-op: 使用簡化的 UserRole enum (USER, TEACHER, ADMIN)
    // 不再需要複雜的 AccessControl
})
