/** The mark from the tab of the browser with the name. The L is cut out, so any background fits. */
export function Brand({ name }: { name: string | undefined }) {
  return (
    <>
      <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M8 0h16a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8ZM7 6v20h6V6ZM15 20v6h10v-6Z"
        />
      </svg>
      {name}
    </>
  );
}
