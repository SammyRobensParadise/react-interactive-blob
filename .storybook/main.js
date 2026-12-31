module.exports = {
  stories: ['../src/**/*.stories.mdx', '../src/**/*.stories.@(js|jsx|ts|tsx)'],
  addons: [
    '@storybook/addon-links',
    '@storybook/addon-essentials',
    '@storybook/addon-interactions',
    '@storybook/addon-controls'
  ],
  framework: '@storybook/react',
  // react-docgen-typescript (the 6.5 default) is incompatible with TypeScript 5
  typescript: { reactDocgen: 'react-docgen' }
}
