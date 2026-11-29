import { useEffect } from 'react';
import { useForm } from '@mantine/form';
import { useTranslation } from 'next-i18next/pages';
import { Autocomplete, Group, Modal, Stack, Text, TextInput } from '@mantine/core';
import { isAxiosError } from 'axios';
import { SWRResponse } from 'swr';
import { CircleFlag } from 'react-circle-flags';

import { Club, ClubFormValues } from '../../interfaces/club';
import { handleRequestError } from '../../services/adapter';
import { createClub, updateClub } from '../../services/club';
import {
  COUNTRY_OPTIONS,
  countryCodeFromName,
} from '../../utils/countries';
import { showErrorNotification } from '../utils/error_notification';
import ModalFooter from './modal_footer';

export default function ClubModal({
  club,
  swrClubsResponse,
  opened,
  setOpened,
}: {
  club: Club | null;
  swrClubsResponse: SWRResponse;
  opened: boolean;
  setOpened: (o: boolean) => void;
}) {
  const { t } = useTranslation();
  const isEdit = Boolean(club);
  const operationText = isEdit
    ? t('edit_club_header', 'Edit Club')
    : t('create_club_button');

  const form = useForm<ClubFormValues>({
    initialValues: {
      name:           club?.name           ?? '',
      abbreviation:   club?.abbreviation   ?? '',
      country:        club?.country        ?? '',
      representative: club?.representative ?? '',
      contact_email:  club?.contact_email  ?? '',
    },
    validate: {
      name:         (v) => (v.length > 0 ? null : t('too_short_name_validation')),
      abbreviation: (v) => (v.length > 0 ? null : t('too_short_abbr_validation')),
      country: (v) => (v.trim() ? null : t('club_country_required', 'Enter a country.')),
    },
  });

  useEffect(() => {
    if (!opened) return;
    if (isEdit && club) {
      form.setValues({
        name:           club.name,
        abbreviation:   club.abbreviation,
        country:        club.country ?? '',
        representative: club.representative ?? '',
        contact_email:  club.contact_email ?? '',
      });
    } else {
      form.setValues({
        name: '',
        abbreviation: '',
        country: '',
        representative: '',
        contact_email: '',
      });
    }
  }, [opened, club, isEdit]);

  const handleSubmit = form.onSubmit(async (values) => {
    const payload = {
      ...values,
      country: values.country.trim(),
    };
    try {
      if (club) {
        await updateClub(club.id, payload);
      } else {
        await createClub(payload);
      }
    } catch (error) {
      if (isAxiosError<{ detail?: { field?: string } }>(error)) {
        if (error.response?.status === 409) {
          const field = error.response.data?.detail?.field;
          if (field === 'name') {
            form.setFieldError(
              field,
              t('duplicate_club_name', 'This club name is already in use.'),
            );
            return;
          }
          if (field === 'abbreviation') {
            form.setFieldError(
              field,
              t('duplicate_club_abbreviation', 'This club abbreviation is already in use.'),
            );
            return;
          }
        }
        handleRequestError(error);
      } else {
        showErrorNotification(
          t('club_save_failed', 'Could not save the club. Please try again.'),
        );
      }
      return;
    }
    await swrClubsResponse.mutate();
    setOpened(false);
  });

  return (
    <>
      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title={operationText}
        centered
        closeOnClickOutside={false}
        zIndex={2000}
      >
        <form onSubmit={handleSubmit}>
          <Stack gap="md">
            <TextInput
              withAsterisk
              label={t('name_input_label', 'Name')}
              placeholder={t('club_name_input_placeholder', 'Enter club name')}
              {...form.getInputProps('name')}
            />

            <TextInput
              withAsterisk
              label={t('abbreviation_input_label', 'Abbreviation')}
              placeholder={t('abbreviation_input_placeholder', 'Enter club abbreviation')}
              {...form.getInputProps('abbreviation')}
            />

            <Autocomplete
              withAsterisk
              aria-required="true"
              label={t('country_input_label', 'Country')}
              placeholder={t('country_input_placeholder', 'Start typing a country')}
              data={COUNTRY_OPTIONS.map((c) => c.name)}
              limit={12}
              comboboxProps={{ withinPortal: true, zIndex: 2100 }}
              leftSection={
                form.values.country.trim() ? (
                  <CircleFlag
                    countryCode={countryCodeFromName(form.values.country)}
                    height="16"
                    style={{ pointerEvents: 'none' }}
                  />
                ) : undefined
              }
              renderOption={({ option }) => (
                <Group gap="sm" wrap="nowrap">
                  <CircleFlag
                    countryCode={countryCodeFromName(option.value)}
                    height="18"
                  />
                  <Text size="sm">{option.value}</Text>
                </Group>
              )}
              {...form.getInputProps('country')}
            />

            <TextInput
              label={t('representative_input_label', 'Representative')}
              placeholder={t('representative_input_placeholder', 'Enter representative name')}
              {...form.getInputProps('representative')}
            />

            <TextInput
              type="email"
              label={t('contact_email_input_label', 'Contact Email')}
              placeholder={t('contact_email_input_placeholder', 'Enter contact email')}
              {...form.getInputProps('contact_email')}
            />
          </Stack>
          <ModalFooter
            onCancel={() => setOpened(false)}
            primaryAction="save"
            primaryLabel={t('save_button')}
            primaryType="submit"
            primaryLoading={form.submitting}
          />
        </form>
      </Modal>
    </>
  );
}
