window.__ModuleLoader__.load({
  id: '@local/sidebar-entry-plugin',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    function SidebarEntry() {
      return h('div', {
        style: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '48px',
          cursor: 'pointer',
          padding: '0 12px',
          borderRadius: '8px',
          color: 'var(--color-text-primary)',
          fontSize: '14px',
          fontWeight: 500,
          transition: 'background-color 0.15s ease',
        },
        onMouseEnter: (e) => {
          e.currentTarget.style.backgroundColor = 'var(--color-bg-hover)';
        },
        onMouseLeave: (e) => {
          e.currentTarget.style.backgroundColor = 'transparent';
        },
        onClick: () => {
          // Handle click - could navigate to a panel or show a modal
          console.log('Sidebar entry clicked');
        },
        title: '暮光海岛调查工具',
      }, [
        h('svg', {
          key: 'icon',
          width: '20',
          height: '20',
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: '2',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          style: { marginRight: '8px', flexShrink: 0 },
        }, [
          h('path', { key: 'path1', d: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z' }),
          h('polyline', { key: 'path2', points: '3.27 6.96 12 12.01 20.73 6.96' }),
          h('line', { key: 'path3', x1: '12', y1: '22.08', x2: '12', y2: '12' }),
        ]),
        '暮光海岛',
      ]);
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: 'twilight-island-investigation', order: 10,
        }, SidebarEntry));
      },
    };
  },
});