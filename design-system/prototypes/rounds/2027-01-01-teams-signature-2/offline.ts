// The product language module remembers the chosen language even on file://.
// Give it the same storage-free environment as the sandbox, before it loads.
for (const name of ["localStorage", "sessionStorage"]) {
	Object.defineProperty(window, name, { value: undefined, configurable: true });
}
