
export const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export const trimTags = ({ value }: { value: unknown }): unknown => {
  if (!Array.isArray(value)) {
    return value;
  }

  return value
    .filter(
      (tag): tag is string => typeof tag === 'string' && tag.trim() !== '',
    )
    .map((tag) => tag.trim());
};
