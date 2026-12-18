import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Enable image optimization
  images: {
    remotePatterns: [],
  },
  turbopack: {
    rules: {
      // '*' will match all file paths, but we restrict where our
      // rule runs with a condition.
      '*': {
        condition: {
          all: [
            // 'foreign' is a built-in condition.
            { not: 'foreign' },
            // 'path' can be a RegExp or a glob string. A RegExp matches
            // anywhere in the full project-relative file path.
            { path: /^img\/[0-9]{3}\// },
            {
              any: [
                { path: '*.svg' },
                // 'query' matches anywhere in the full query string,
                // which can be empty, or start with `?`.
                { query: /[?&]svgr(?=&|$)/ },
                // 'content' is always a RegExp, and can match
                // anywhere in the file.
                { content: /\<svg\W/ },
              ],
            },
          ],
        },
        loaders: ['@svgr/webpack'],
        as: '*.js',
      }
    }
  },
  // turbopack(config) {
  //   // Grab the existing rule that handles SVG imports
  //   const fileLoaderRule = config.module.rules.find((rule) => rule.test?.test?.('.svg'));

  //   if (fileLoaderRule) {
  //     config.module.rules.push(
  //       // Reapply the existing rule, but only for svg imports ending in ?url
  //       {
  //         ...fileLoaderRule,
  //         test: /\.svg$/i,
  //         resourceQuery: /url/, // *.svg?url
  //       },
  //       // Convert all other *.svg imports to React components
  //       {
  //         test: /\.svg$/i,
  //         issuer: fileLoaderRule.issuer,
  //         resourceQuery: {
  //           not: [
  //             ...(Array.isArray(fileLoaderRule.resourceQuery?.not)
  //               ? fileLoaderRule.resourceQuery.not
  //               : fileLoaderRule.resourceQuery?.not
  //                 ? [fileLoaderRule.resourceQuery.not]
  //                 : []),
  //             /url/,
  //           ],
  //         },
  //         use: ['@svgr/webpack'],
  //       },
  //     );

  //     // Modify the file loader rule to ignore *.svg, since we have it handled now.
  //     fileLoaderRule.exclude = /\.svg$/i;
  //   } else {
  //     config.module.rules.push({
  //       test: /\.svg$/i,
  //       use: ['@svgr/webpack'],
  //     });
  //   }

  //   return config;
  // },
  // // // Logging configuration
  // logging: {
  //   fetches: {
  //     fullUrl: true,
  //   },
  // },
};

export default nextConfig;
