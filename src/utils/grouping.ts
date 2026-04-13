export const chunkItems = <T,>(items: T[], chunkSize: number): T[][] => {
  const groups: T[][] = [];

  for (let index = 0; index < items.length; index += chunkSize) {
    groups.push(items.slice(index, index + chunkSize));
  }

  return groups;
};
