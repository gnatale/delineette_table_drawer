import "./PhoneDesktopNotice.css";

/** Blocks touch-first devices from using the editor once a document is open. */
export function PhoneDesktopNotice() {
  return (
    <div
      className="phone-desktop-notice"
      role="dialog"
      aria-modal="true"
      aria-labelledby="phone-desktop-notice-title"
    >
      <div className="phone-desktop-notice__card">
        <h2
          id="phone-desktop-notice-title"
          className="phone-desktop-notice__title"
        >
          Open Delineette on a computer
        </h2>
        <p className="phone-desktop-notice__body">
          Drawing tables on PDFs needs a mouse and a larger screen. Open this
          page on a computer to continue.
        </p>
      </div>
    </div>
  );
}
