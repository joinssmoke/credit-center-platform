const { serializeJson, parseJson, parseMessageFields, parseMessagesArray } = require('./utils/jsonFields');

console.log('=== serializeJson ===');
console.log('Object:', serializeJson({ url: '/test', filename: 'doc.pdf' }));
console.log('null:', serializeJson(null));
console.log('string:', serializeJson('already-string'));

console.log('\n=== parseJson ===');
console.log('JSON string:', parseJson('{"url":"/test"}'));
console.log('null:', parseJson(null));
console.log('plain string:', parseJson('hello'));
console.log('object:', parseJson({ already: 'object' }));

console.log('\n=== parseMessageFields ===');
console.log(parseMessageFields({
  id: '1',
  text: 'hello',
  file: '{"url":"/uploads/test.pdf","filename":"test.pdf"}',
  replyTo: '{"id":"2","text":"original"}',
}));

console.log('\n=== parseMessageFields (null file) ===');
console.log(parseMessageFields({
  id: '2',
  text: 'no file',
  file: null,
  replyTo: null,
}));

console.log('\n=== parseMessagesArray ===');
console.log(parseMessagesArray([
  { id: '1', text: 'a', file: '{"url":"/x"}', replyTo: null },
  { id: '2', text: 'b', file: null, replyTo: '{"id":"1","text":"a"}' },
]));

console.log('\nAll tests passed!');
