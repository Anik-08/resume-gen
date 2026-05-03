import { ReactNode } from "react";

/**
 * 3-panel flex wrapper for Customize
 */
export default function CustomizeLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 0;
          }
          html, body {
            width: 210mm !important;
            height: 297mm !important;
          }
          body { 
            background: white !important; 
            margin: 0 !important; 
            padding: 0 !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          /* Print ONLY the resume page (hide the rest of the app shell) */
          body * {
            visibility: hidden !important;
          }
          .resume-print-area,
          .resume-print-area * {
            visibility: visible !important;
          }
          .resume-print-area {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 210mm !important;
            min-height: 297mm !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            overflow: visible !important;
          }
          .resume-page {
            width: 210mm !important;
            min-height: 297mm !important;
            margin: 0 !important;
            max-width: 210mm !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            overflow: visible !important;
          }
          .hide-on-print {
            display: none !important;
          }
          .print-full-width {
            width: 100% !important;
            max-width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
            background: white !important;
            box-shadow: none !important;
          }
        }
      `}</style>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          minHeight: "100vh",
          margin: 0,
          background: "#fff",
          overflow: "visible",
        }}
      >
        {children}
      </div>
    </>
  );
}
