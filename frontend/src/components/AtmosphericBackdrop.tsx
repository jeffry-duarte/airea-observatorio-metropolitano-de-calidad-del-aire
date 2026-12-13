/**
 * @license
 * Copyright 2026 Jeffry Andrés Duarte Carrascal, Luna Valentina Hernandez Solano, Duván Steven Rodríguez Rodríguez, María Paula Padilla Calderón
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export const AtmosphericBackdrop: React.FC = () => (
  <div className="airea-atmosphere-backdrop" aria-hidden="true">
    <svg
      className="h-full w-full"
      viewBox="0 0 1440 900"
      preserveAspectRatio="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        className="airea-atmosphere-wave airea-atmosphere-wave-dashed"
        d="M -80 335 C 220 270 430 360 720 325 S 1170 275 1520 330"
      />
      <path
        className="airea-atmosphere-wave"
        d="M -80 470 C 240 410 430 510 760 455 S 1220 410 1520 470"
      />
      <path
        className="airea-atmosphere-wave airea-atmosphere-wave-dashed"
        d="M -80 565 C 220 500 470 605 790 550 S 1230 500 1520 560"
      />
      <path
        className="airea-atmosphere-hill airea-atmosphere-hill-far"
        d="M 0 650 C 180 580 300 625 460 635 C 650 650 735 570 905 585 C 1080 600 1170 500 1325 540 C 1380 555 1415 575 1440 570 L 1440 900 L 0 900 Z"
      />
      <path
        className="airea-atmosphere-hill airea-atmosphere-hill-mid"
        d="M 0 725 C 165 680 300 700 460 725 C 645 755 760 660 940 665 C 1125 670 1260 755 1440 690 L 1440 900 L 0 900 Z"
      />
      <path
        className="airea-atmosphere-hill airea-atmosphere-hill-near"
        d="M 0 805 C 175 735 320 750 475 785 C 670 830 785 735 970 745 C 1160 755 1280 835 1440 780 L 1440 900 L 0 900 Z"
      />
      <circle className="airea-atmosphere-particle" cx="190" cy="105" r="4" />
      <circle className="airea-atmosphere-particle" cx="378" cy="215" r="3" />
      <circle className="airea-atmosphere-particle" cx="1120" cy="145" r="4" />
      <circle className="airea-atmosphere-particle" cx="1290" cy="260" r="3" />
    </svg>
  </div>
);
