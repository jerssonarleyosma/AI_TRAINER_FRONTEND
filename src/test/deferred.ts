export function deferred<T>() {
  let resolve: (value: T) => void = () => {
    throw new Error('Promesa todavía no preparada.');
  };
  let reject: (error: Error) => void = () => {
    throw new Error('Promesa todavía no preparada.');
  };
  const promise = new Promise<T>((finish, fail) => {
    resolve = finish;
    reject = fail;
  });
  return { promise, resolve, reject };
}
