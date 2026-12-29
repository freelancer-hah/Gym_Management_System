import { supabase } from '../supabase'

export async function uploadMemberPhoto(file: File, memberCode: string): Promise<string> {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const fileName = `${memberCode}-${Date.now()}.${ext}`

    const { error } = await supabase.storage
        .from('member-photos')
        .upload(fileName, file, { cacheControl: '3600', upsert: false })

    if (error) throw error

    const { data } = supabase.storage
        .from('member-photos')
        .getPublicUrl(fileName)

    return data.publicUrl
}