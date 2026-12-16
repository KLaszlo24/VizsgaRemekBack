import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  health() {
    return {
      name: 'Közösségi programok API',
      status: 'ok',
    };
  }
}
