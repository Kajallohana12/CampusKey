/**
 * @format
 */

import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

function visibleText(root) {
  return root
    .findAllByType(Text)
    .map((node) => {
      const {children} = node.props;
      return Array.isArray(children) ? children.join('') : String(children ?? '');
    })
    .join(' ');
}

test('renders the sign-in screen for an anonymous session', async () => {
  let renderer;

  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
    await Promise.resolve();
  });

  const text = visibleText(renderer.root);
  expect(text).toContain('Sign in');
  expect(text).toContain('CampusKey');
  expect(text).toContain('Apply for admission');
});
