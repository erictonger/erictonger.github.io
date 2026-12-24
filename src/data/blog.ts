export const blogCategories = {
  'routing-switching': { label: 'Routing & Switching', icon: 'network' },
  'network-automation': { label: 'Network Automation', icon: 'network' },
  'observability': { label: 'Observability', icon: 'automation' },
  'backend-engineering': { label: 'Backend Engineering', icon: 'terminal' },
  'customer-success': { label: 'Customer Success', icon: 'bag' },
} as const;

export type BlogCategory = keyof typeof blogCategories;
export const blogCategoryIds = Object.keys(blogCategories) as BlogCategory[];
export const categoryHref = (category: BlogCategory | '') => category ? '/posts/?category=' + category : '/posts/';
