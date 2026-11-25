import { FormErrorOrDescription } from '@app-builder/components/Form/Tanstack/FormErrorOrDescription';
import { useCreateListMutation } from '@app-builder/queries/lists/create-list';
import { CreateListPayload, createListPayloadSchema } from '@app-builder/schemas/lists';
import { getFieldErrors } from '@app-builder/utils/form';
import { useForm } from '@tanstack/react-form';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, Input, Modal, SelectV2 } from 'ui-design-system';
import { Icon } from 'ui-icons';
import { Nudge } from '../Nudge';

export function CreateListModal({ hasAnyEntitlement }: { hasAnyEntitlement: boolean }) {
  const { t } = useTranslation(['lists', 'navigation', 'common']);
  const createListMutation = useCreateListMutation();

  const form = useForm({
    defaultValues: {
      name: '',
      description: '',
      kind: 'text',
    } as CreateListPayload,
    onSubmit: async ({ value }) => {
      try {
        const res = await createListMutation.mutateAsync(value);
        // On success the server redirects — this only runs if it returned an error object
        if (res && 'error' in res) {
          toast.error(t('common:errors.list.duplicate_list_name'));
          return;
        }
      } catch {
        toast.error(t('common:errors.unknown'));
      }
    },
    validators: {
      onSubmitAsync: createListPayloadSchema,
    },
  });

  return (
    <Modal.Root>
      <Modal.Trigger asChild>
        <Button size="medium">
          <Icon icon="plus" className="size-5" />
          {t('lists:create_list.title')}
        </Button>
      </Modal.Trigger>
      <Modal.Content>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            form.handleSubmit();
          }}
        >
          <Modal.Title>{t('lists:create_list.title')}</Modal.Title>
          <div className="flex flex-col gap-lg p-lg">
            <div className="flex flex-1 flex-col gap-md">
              <form.Field name="name">
                {(field) => (
                  <div className="flex flex-col gap-sm">
                    <label htmlFor={field.name}>{t('lists:name')}</label>
                    <Input
                      id={field.name}
                      type="text"
                      name={field.name}
                      defaultValue={field.state.value}
                      onChange={(e) => field.handleChange(e.currentTarget.value)}
                      onBlur={field.handleBlur}
                      aria-invalid={field.state.meta.errors.length > 0 || undefined}
                      borderColor={field.state.meta.errors.length === 0 ? 'greyfigma-90' : 'redfigma-47'}
                      placeholder={t('lists:create_list.name_placeholder')}
                    />
                    <FormErrorOrDescription errors={getFieldErrors(field.state.meta.errors)} />
                  </div>
                )}
              </form.Field>
              <form.Field name="description">
                {(field) => (
                  <div className="flex flex-col gap-sm">
                    <label htmlFor={field.name}>{t('lists:description')}</label>
                    <Input
                      id={field.name}
                      type="text"
                      name={field.name}
                      defaultValue={field.state.value}
                      onChange={(e) => field.handleChange(e.currentTarget.value)}
                      onBlur={field.handleBlur}
                      aria-invalid={field.state.meta.errors.length > 0 || undefined}
                      borderColor={field.state.meta.errors.length === 0 ? 'greyfigma-90' : 'redfigma-47'}
                      placeholder={t('lists:create_list.description_placeholder')}
                    />
                    <FormErrorOrDescription errors={getFieldErrors(field.state.meta.errors)} />
                  </div>
                )}
              </form.Field>

              <form.Field name="kind">
                {(field) => (
                  <div className="flex flex-1 flex-col gap-sm">
                    <label htmlFor={field.name}>{t('lists:kind')}</label>
                    <SelectV2
                      className="w-full overflow-hidden"
                      value={field.state.value}
                      onChange={(value) => field.handleChange(value)}
                      placeholder={t('lists:kind')}
                      options={[
                        {
                          label: t('lists:kind.text'),
                          value: 'text' as const,
                        },
                        {
                          label: (
                            <span className="flex w-full items-center gap-sm">
                              <span>{t('lists:kind.cidrs')}</span>
                              {!hasAnyEntitlement ? <Nudge kind="restricted" content={t('common:premium')} /> : null}
                            </span>
                          ),
                          value: 'cidrs' as const,
                        },
                      ].filter((option) => hasAnyEntitlement || option.value !== 'cidrs')}
                    />
                    <FormErrorOrDescription errors={getFieldErrors(field.state.meta.errors)} />
                  </div>
                )}
              </form.Field>
            </div>
          </div>
          <Modal.Footer>
            <Modal.FooterButton isCloseButton label={t('common:cancel')} />
            <Modal.FooterButton
              label={t('lists:create_list.button_accept')}
              type="submit"
              name="create"
              isLoading={createListMutation.isPending}
            />
          </Modal.Footer>
        </form>
      </Modal.Content>
    </Modal.Root>
  );
}
