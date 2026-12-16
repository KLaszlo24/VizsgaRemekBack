import { Controller, Get } from '@nestjs/common';

const holidays = [
  { month: 1, day: 1, title: 'Boldog új évet!', message: 'Kívánunk programokban és közösségi élményekben gazdag új évet!' },
  { month: 3, day: 15, title: 'Március 15.', message: 'Emlékezzünk együtt nemzeti ünnepünkre!' },
  { month: 8, day: 20, title: 'Boldog államalapítás ünnepét!', message: 'Kellemes ünneplést és szép augusztus 20-át kívánunk!' },
  { month: 10, day: 23, title: 'Október 23.', message: 'Méltó megemlékezést kívánunk nemzeti ünnepünkön!' },
  { month: 12, day: 24, title: 'Kellemes karácsonyi ünnepeket!', message: 'Békés, szeretetteljes karácsonyt kívánunk!' },
  { month: 12, day: 25, title: 'Boldog karácsonyt!', message: 'Töltsd örömmel és közösségi élményekkel az ünnepeket!' },
  { month: 12, day: 26, title: 'Kellemes ünnepeket!', message: 'Békés ünnepeket kívánunk!' },
  { month: 12, day: 31, title: 'Boldog szilvesztert!', message: 'Köszönjük, hogy velünk voltál idén is!' },
];

@Controller('notifications')
export class NotificationsController {
  @Get('holidays')
  holidayNotices() {
    const today = new Date();
    const active = holidays.filter((holiday) => {
      const target = new Date(today.getFullYear(), holiday.month - 1, holiday.day);
      const daysUntil = Math.ceil((target.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86400000);
      return daysUntil >= -1 && daysUntil <= 1;
    });
    return active;
  }
}
