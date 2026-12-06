import { afterEach, describe, expect, it } from 'vitest';
import { readContactConfig } from './contact-config';

type ChannelVariable = 'WHATSAPP_PHONE' | 'INSTAGRAM_HANDLE';

const ORIGINAL: Record<ChannelVariable, string | undefined> = {
  WHATSAPP_PHONE: process.env.WHATSAPP_PHONE,
  INSTAGRAM_HANDLE: process.env.INSTAGRAM_HANDLE,
};

function setVariable(name: ChannelVariable, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }

  process.env[name] = value;
}

function restoreVariables(): void {
  setVariable('WHATSAPP_PHONE', ORIGINAL.WHATSAPP_PHONE);
  setVariable('INSTAGRAM_HANDLE', ORIGINAL.INSTAGRAM_HANDLE);
}

afterEach(restoreVariables);

describe('readContactConfig', () => {
  it('returns both channels already normalized', () => {
    setVariable('WHATSAPP_PHONE', '+55 (11) 99999-9999');
    setVariable('INSTAGRAM_HANDLE', '@calangos.grafica');

    expect(readContactConfig()).toEqual({
      whatsapp: '5511999999999',
      instagram: 'calangos.grafica',
    });
  });

  it('returns nulls when neither channel is configured', () => {
    setVariable('WHATSAPP_PHONE', undefined);
    setVariable('INSTAGRAM_HANDLE', undefined);

    expect(readContactConfig()).toEqual({ whatsapp: null, instagram: null });
  });

  it('drops a WhatsApp value that is not a plausible international number', () => {
    setVariable('WHATSAPP_PHONE', '123');

    expect(readContactConfig().whatsapp).toBeNull();
  });

  it('drops an Instagram value with characters the service does not allow', () => {
    setVariable('INSTAGRAM_HANDLE', 'calangos grafica');

    expect(readContactConfig().instagram).toBeNull();
  });

  it('keeps the channel that is valid when the other is not', () => {
    setVariable('WHATSAPP_PHONE', '5511999999999');
    setVariable('INSTAGRAM_HANDLE', 'calangos/grafica');

    expect(readContactConfig()).toEqual({ whatsapp: '5511999999999', instagram: null });
  });
});
